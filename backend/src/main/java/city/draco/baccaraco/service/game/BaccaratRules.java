// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.game;

import city.draco.baccaraco.domain.enumeration.BetType;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.stream.Collectors;

public final class BaccaratRules {

    private BaccaratRules() {}

    public record Card(int rank, String suit) {
        public int points() {
            return rank < 10 ? rank : 0;
        }
    }

    public record Deal(List<Card> player, List<Card> banker, String winner) {}

    public record Award(String result, BigDecimal returned) {}

    private static final List<String> SUITS = List.of("clubs", "diamonds", "hearts", "spades");

    // Maximum banker total that draws, indexed by the player's third-card value.
    // Values 0, 1 and 9 use the default ceiling of 3.
    private static final Map<Integer, Integer> BANKER_DRAW_CEILINGS = Map.of(2, 4, 3, 4, 4, 5, 5, 5, 6, 6, 7, 6, 8, 2);

    public static Card card(int code) {
        return new Card((code % 13) + 1, SUITS.get(code / 13));
    }

    public static int total(List<Card> cards) {
        int units = 0;
        for (Card card : cards) {
            units += card.points();
            if (units >= 10) units -= 10;
        }
        return units;
    }

    public static boolean bankerDraws(int score, Integer third) {
        if (third == null) return score <= 5;
        int ceiling = BANKER_DRAW_CEILINGS.getOrDefault(third, 3);
        return score >= 0 && score <= ceiling;
    }

    public static Deal deal(Supplier<Card> source) {
        List<Card> player = new ArrayList<>(),
            banker = new ArrayList<>();
        for (int count = 0; count < 2; count++) {
            player.add(source.get());
            banker.add(source.get());
        }
        if (Math.max(total(player), total(banker)) < 8) {
            Integer third = null;
            if (total(player) <= 5) {
                Card drawn = source.get();
                player.add(drawn);
                third = drawn.points();
            }
            if (bankerDraws(total(banker), third)) banker.add(source.get());
        }
        String winner = total(player) == total(banker) ? "TIE" : total(player) > total(banker) ? "PLAYER" : "BANKER";
        return new Deal(List.copyOf(player), List.copyOf(banker), winner);
    }

    private static boolean pair(List<Card> hand) {
        return hand.get(0).rank() == hand.get(1).rank();
    }

    private static boolean perfect(List<Card> hand) {
        return hand.get(0).equals(hand.get(1));
    }

    public static Award award(BetType bet, long stake, Deal deal) {
        if (stake < 1 || stake > 100_000) throw new IllegalArgumentException("Invalid stake");
        if ((bet == BetType.PLAYER || bet == BetType.BANKER) && deal.winner().equals("TIE")) return new Award(
            "PUSH",
            BigDecimal.valueOf(stake).setScale(2)
        );
        boolean won = switch (bet) {
            case PLAYER, BANKER, TIE -> bet.name().equals(deal.winner());
            case PLAYER_PAIR -> pair(deal.player());
            case BANKER_PAIR -> pair(deal.banker());
            case EITHER_PAIR -> pair(deal.player()) || pair(deal.banker());
            case PERFECT_PAIR -> perfect(deal.player()) || perfect(deal.banker());
        };
        if (!won) return new Award("LOSE", new BigDecimal("0.00"));
        BigDecimal multiplier = switch (bet) {
            case PLAYER -> new BigDecimal("2.00");
            case BANKER -> new BigDecimal("1.95");
            case TIE -> new BigDecimal("9.00");
            case PLAYER_PAIR, BANKER_PAIR -> new BigDecimal("12.00");
            case EITHER_PAIR -> new BigDecimal("6.00");
            case PERFECT_PAIR -> new BigDecimal("26.00");
        };
        BigDecimal returned = BigDecimal.valueOf(stake).multiply(multiplier);
        return new Award("WIN", returned);
    }

    public static String encode(List<Card> cards) {
        return cards
            .stream()
            .map(c -> String.valueOf(SUITS.indexOf(c.suit()) * 13 + c.rank() - 1))
            .collect(Collectors.joining(","));
    }

    public static List<Card> decode(String saved) {
        return saved == null || saved.isEmpty()
            ? List.of()
            : Arrays.stream(saved.split(",")).map(Integer::parseInt).map(BaccaratRules::card).toList();
    }
}
