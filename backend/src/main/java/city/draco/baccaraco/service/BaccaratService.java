// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service;

import static city.draco.baccaraco.service.exception.DomainException.require;

import city.draco.baccaraco.domain.ChipTransaction;
import city.draco.baccaraco.domain.GameRound;
import city.draco.baccaraco.domain.RoundWager;
import city.draco.baccaraco.domain.User;
import city.draco.baccaraco.domain.enumeration.BetType;
import city.draco.baccaraco.repository.ChipTransactionRepository;
import city.draco.baccaraco.repository.GameRoundRepository;
import city.draco.baccaraco.service.UserService;
import city.draco.baccaraco.service.dto.ChipTransactionDTO;
import city.draco.baccaraco.service.dto.GameRoundDTO;
import city.draco.baccaraco.service.dto.PageDTO;
import city.draco.baccaraco.service.dto.TableStateDTO;
import city.draco.baccaraco.service.dto.WagerDTO;
import city.draco.baccaraco.service.dto.WagerLineDTO;
import city.draco.baccaraco.service.dto.WagerResultDTO;
import city.draco.baccaraco.service.exception.DomainException;
import city.draco.baccaraco.service.game.BaccaratRules;
import city.draco.baccaraco.service.game.BaccaratShoe;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class BaccaratService {

    public static final int MAX_STAKE = 100_000;
    private final UserService userService;
    private final GameRoundRepository gameRoundRepository;
    private final ChipTransactionRepository chipTransactionRepository;
    private final SecureRandom random = new SecureRandom();

    public BaccaratService(
        UserService userService,
        GameRoundRepository gameRoundRepository,
        ChipTransactionRepository chipTransactionRepository
    ) {
        this.userService = userService;
        this.gameRoundRepository = gameRoundRepository;
        this.chipTransactionRepository = chipTransactionRepository;
    }

    public static Pageable pagination(int page, int size) {
        require(page >= 0 && size >= 1 && size <= 100, 400, "Page must be nonnegative and size must be 1–100");
        return PageRequest.of(page, size);
    }

    private static String commandKey(String owner, String command) {
        try {
            String canonical = UUID.fromString(command).toString();
            require(canonical.equalsIgnoreCase(command), 400, "Use a full UUID command identifier");
            return owner + ":" + canonical;
        } catch (IllegalArgumentException | NullPointerException exception) {
            throw new DomainException(400, "Use a full UUID command identifier");
        }
    }

    public static GameRoundDTO view(GameRound r) {
        return r == null
            ? null
            : new GameRoundDTO(
                  r.getId(),
                  r.getBet(),
                  r.getStake(),
                  r.getState(),
                  r.getOutcome(),
                  r.getWinner(),
                  r.getReturned(),
                  r.getBalance(),
                  BaccaratRules.decode(r.getPlayer()),
                  BaccaratRules.decode(r.getBanker()),
                  r.getCreated(),
                  r.getCompleted(),
                  lines(r)
                      .stream()
                      .map(w -> new WagerResultDTO(w.getBet(), w.getStake(), w.getResult(), w.getReturned()))
                      .toList()
              );
    }

    private GameRound own(String owner, String id) {
        GameRound round = gameRoundRepository.findById(id).orElseThrow(() -> new DomainException(404, "GameRound not found"));
        require(round.getOwner().equals(owner), 404, "GameRound not found");
        return round;
    }

    private TableStateDTO snapshot(User account) {
        return new TableStateDTO(
            account.getBalance(),
            account.getPending() == null ? null : view(own(account.getName(), account.getPending())),
            account.getPrevious() == null ? null : view(own(account.getName(), account.getPrevious())),
            account.getRefillAt()
        );
    }

    public TableStateDTO table(String owner) {
        return snapshot(userService.locked(owner));
    }

    private void record(User account, String category, BigDecimal delta, String round, String key) {
        BigDecimal balance = account.getBalance().add(delta).setScale(2);
        require(
            balance.signum() >= 0 && balance.compareTo(new BigDecimal("9000000000000.00")) <= 0,
            409,
            "Chip balance is outside the supported range"
        );
        account.setBalance(balance);
        ChipTransaction entry = new ChipTransaction();
        entry.setOwner(account.getName());
        entry.setCategory(category);
        entry.setDelta(delta);
        entry.setBalance(balance);
        entry.setRoundId(round);
        entry.setCommandKey(key);
        chipTransactionRepository.save(entry);
    }

    private static List<RoundWager> lines(GameRound round) {
        if (!round.getWagers().isEmpty()) return round.getWagers();
        RoundWager legacy = new RoundWager(round.getBet(), round.getStake());
        if (!round.getState().equals("RESERVED")) legacy.settle(round.getOutcome(), round.getReturned());
        return List.of(legacy);
    }

    private static List<WagerLineDTO> normalize(WagerDTO input) {
        require(input.wagers() == null || (input.bet() == null && input.stake() == null), 400, "Use either a single wager or a wager list");
        List<WagerLineDTO> lines =
            input.wagers() == null ? List.of(new WagerLineDTO(input.bet(), input.stake() == null ? 0 : input.stake())) : input.wagers();
        require(!lines.isEmpty() && lines.size() <= BetType.values().length, 400, "Choose 1–7 wagers");
        EnumMap<BetType, Long> ordered = new EnumMap<>(BetType.class);
        for (WagerLineDTO line : lines) {
            require(line != null && line.bet() != null, 400, "Choose a supported wager");
            BetType bet;
            try {
                bet = BetType.valueOf(line.bet());
            } catch (IllegalArgumentException exception) {
                throw new DomainException(400, "Choose a supported wager");
            }
            require(line.stake() >= 1 && line.stake() <= MAX_STAKE, 400, "Stake must be 1–100000 whole chips");
            require(ordered.putIfAbsent(bet, line.stake()) == null, 400, "Combine duplicate wager types first");
        }
        return ordered
            .entrySet()
            .stream()
            .map(e -> new WagerLineDTO(e.getKey().name(), e.getValue()))
            .toList();
    }

    public GameRoundDTO reserve(String owner, WagerDTO input) {
        User account = userService.locked(owner);
        String key = commandKey(owner, input.command());
        List<WagerLineDTO> requested = normalize(input);
        long stake = requested.stream().mapToLong(WagerLineDTO::stake).sum();
        require(stake <= MAX_STAKE, 400, "Total stake must not exceed 100000 chips");
        GameRound repeated = gameRoundRepository.findByCommandKey(key).orElse(null);
        if (repeated != null) {
            require(
                lines(repeated)
                    .stream()
                    .map(w -> new WagerLineDTO(w.getBet(), w.getStake()))
                    .toList()
                    .equals(requested),
                409,
                "That command identifier belongs to a different wager"
            );
            return view(repeated);
        }
        require(account.getPending() == null, 409, "Deal or cancel the reserved wager first");
        require(account.getBalance().compareTo(BigDecimal.valueOf(stake)) >= 0, 409, "Not enough chips");
        GameRound round = new GameRound();
        round.setId(UUID.randomUUID().toString());
        round.setOwner(owner);
        round.setCommandKey(key);
        round.setBet(requested.size() == 1 ? requested.getFirst().bet() : "MULTIPLE");
        round.setStake(stake);
        round.setWagers(
            requested
                .stream()
                .map(w -> new RoundWager(w.bet(), w.stake()))
                .toList()
        );
        record(account, "RESERVE", BigDecimal.valueOf(stake).negate(), round.getId(), null);
        round.setBalance(account.getBalance());
        account.setPending(round.getId());
        gameRoundRepository.save(round);
        return view(round);
    }

    public GameRoundDTO deal(String owner, String id) {
        User account = userService.locked(owner);
        GameRound round = own(owner, id);
        if (round.getState().equals("SETTLED")) return view(round);
        require(round.getState().equals("RESERVED") && id.equals(account.getPending()), 409, "This wager cannot be dealt");
        BaccaratShoe shoe = BaccaratShoe.restore(account.getShoe(), random);
        BaccaratRules.Deal deal = shoe.deal();
        BigDecimal returned = new BigDecimal("0.00");
        List<RoundWager> wagers = lines(round);
        for (RoundWager wager : wagers) {
            BaccaratRules.Award award = BaccaratRules.award(BetType.valueOf(wager.getBet()), wager.getStake(), deal);
            wager.settle(award.result(), award.returned());
            returned = returned.add(award.returned());
        }
        round.setWagers(wagers);
        account.setShoe(shoe.save());
        round.setPlayer(BaccaratRules.encode(deal.player()));
        round.setBanker(BaccaratRules.encode(deal.banker()));
        int profit = returned.compareTo(BigDecimal.valueOf(round.getStake()));
        round.setOutcome(wagers.size() == 1 ? wagers.getFirst().getResult() : profit > 0 ? "WIN" : profit < 0 ? "LOSE" : "PUSH");
        round.setWinner(deal.winner());
        round.setReturned(returned);
        round.setState("SETTLED");
        round.setCompleted(Instant.now());
        record(account, "SETTLE", returned, id, null);
        round.setBalance(account.getBalance());
        account.setPending(null);
        account.setPrevious(id);
        return view(round);
    }

    public GameRoundDTO cancel(String owner, String id) {
        User account = userService.locked(owner);
        GameRound round = own(owner, id);
        if (round.getState().equals("CANCELLED")) return view(round);
        require(round.getState().equals("RESERVED") && id.equals(account.getPending()), 409, "Only reserved wagers can be cancelled");
        record(account, "CANCEL", BigDecimal.valueOf(round.getStake()), id, null);
        account.setPending(null);
        round.setReturned(BigDecimal.valueOf(round.getStake()).setScale(2));
        List<RoundWager> wagers = lines(round);
        wagers.forEach(w -> w.settle("CANCELLED", BigDecimal.valueOf(w.getStake()).setScale(2)));
        round.setWagers(wagers);
        round.setBalance(account.getBalance());
        round.setState("CANCELLED");
        round.setCompleted(Instant.now());
        return view(round);
    }

    public TableStateDTO refill(String owner, String command) {
        User account = userService.locked(owner);
        String key = commandKey(owner, command);
        if (chipTransactionRepository.findByCommandKey(key).isPresent()) return snapshot(account);
        require(
            account.getPending() == null && account.getBalance().compareTo(new BigDecimal("1000.00")) < 0,
            409,
            "Refill requires fewer than 1000 chips and no reserved wager"
        );
        require(!account.getRefillAt().isAfter(Instant.now()), 429, "Refill is available once per hour");
        record(account, "REFILL", new BigDecimal("1000.00").subtract(account.getBalance()), null, key);
        account.setRefillAt(Instant.now().plusSeconds(3600));
        return snapshot(account);
    }

    public GameRoundDTO round(String owner, String id) {
        userService.locked(owner);
        return view(own(owner, id));
    }

    public PageDTO<GameRoundDTO> history(String owner, int page, int size) {
        userService.locked(owner);
        Page<GameRound> result = gameRoundRepository.findByOwnerOrderByCreatedDescIdDesc(owner, pagination(page, size));
        return new PageDTO<>(result.stream().map(BaccaratService::view).toList(), result.getTotalElements(), page, size);
    }

    public PageDTO<ChipTransactionDTO> ledger(String owner, int page, int size) {
        userService.locked(owner);
        Page<ChipTransaction> result = chipTransactionRepository.findByOwnerOrderBySequenceDesc(owner, pagination(page, size));
        return new PageDTO<>(
            result
                .stream()
                .map(e ->
                    new ChipTransactionDTO(e.getSequence(), e.getCategory(), e.getDelta(), e.getBalance(), e.getRoundId(), e.getOccurred())
                )
                .toList(),
            result.getTotalElements(),
            page,
            size
        );
    }
}
