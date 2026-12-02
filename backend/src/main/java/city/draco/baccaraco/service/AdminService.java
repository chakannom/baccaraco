// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service;

import static city.draco.baccaraco.service.exception.DomainException.require;

import city.draco.baccaraco.domain.AdminAudit;
import city.draco.baccaraco.domain.User;
import city.draco.baccaraco.repository.AdminAuditRepository;
import city.draco.baccaraco.repository.ChipTransactionRepository;
import city.draco.baccaraco.repository.GameRoundRepository;
import city.draco.baccaraco.repository.UserRepository;
import city.draco.baccaraco.security.WebSessionService;
import city.draco.baccaraco.service.BaccaratService;
import city.draco.baccaraco.service.dto.AdminAuditDTO;
import city.draco.baccaraco.service.dto.AdminSummaryDTO;
import city.draco.baccaraco.service.dto.AdminUserDTO;
import city.draco.baccaraco.service.dto.LedgerCheckDTO;
import city.draco.baccaraco.service.dto.PageDTO;
import java.math.BigDecimal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class AdminService {

    private final UserService userService;
    private final UserRepository userRepository;
    private final GameRoundRepository gameRoundRepository;
    private final WebSessionService sessions;
    private final ChipTransactionRepository chipTransactionRepository;
    private final AdminAuditRepository adminAuditRepository;

    public AdminService(
        UserService userService,
        UserRepository userRepository,
        GameRoundRepository gameRoundRepository,
        WebSessionService sessions,
        ChipTransactionRepository chipTransactionRepository,
        AdminAuditRepository adminAuditRepository
    ) {
        this.userService = userService;
        this.userRepository = userRepository;
        this.gameRoundRepository = gameRoundRepository;
        this.sessions = sessions;
        this.chipTransactionRepository = chipTransactionRepository;
        this.adminAuditRepository = adminAuditRepository;
    }

    private void authorize(String actor) {
        require(userService.locked(actor).getAdministrator(), 403, "Administrator access is required");
    }

    private AdminUserDTO player(User a) {
        return new AdminUserDTO(a.getName(), a.getActive(), a.getAdministrator(), a.getBalance(), a.getJoined());
    }

    public AdminSummaryDTO summary(String actor) {
        authorize(actor);
        return new AdminSummaryDTO(userRepository.count(), gameRoundRepository.count(), gameRoundRepository.countByState("RESERVED"));
    }

    public PageDTO<AdminUserDTO> players(String actor, int page, int size) {
        authorize(actor);
        var request = BaccaratService.pagination(page, size);
        Page<User> result = userRepository.findAll(PageRequest.of(request.getPageNumber(), request.getPageSize(), Sort.by("name")));
        return new PageDTO<>(result.stream().map(this::player).toList(), result.getTotalElements(), page, size);
    }

    public AdminUserDTO active(String actor, String name, Boolean active) {
        authorize(actor);
        require(active != null, 400, "Supply an active flag");
        User subject = userRepository
            .acquire(UserService.canonical(name))
            .orElseThrow(() -> new city.draco.baccaraco.service.exception.DomainException(404, "User not found"));
        require(!subject.getAdministrator(), 409, "Administrator accounts cannot be suspended here");
        subject.setActive(active);
        sessions.revoke(subject.getName());
        AdminAudit event = new AdminAudit();
        event.setActor(actor);
        event.setSubject(subject.getName());
        event.setAction(active ? "ENABLE" : "SUSPEND");
        adminAuditRepository.save(event);
        return player(subject);
    }

    public LedgerCheckDTO check(String actor, String name) {
        authorize(actor);
        User subject = userRepository
            .acquire(UserService.canonical(name))
            .orElseThrow(() -> new city.draco.baccaraco.service.exception.DomainException(404, "User not found"));
        BigDecimal sum = chipTransactionRepository.sum(subject.getName());
        return new LedgerCheckDTO(subject.getName(), subject.getBalance(), sum, subject.getBalance().compareTo(sum) == 0);
    }

    public PageDTO<AdminAuditDTO> audit(String actor, int page, int size) {
        authorize(actor);
        var request = BaccaratService.pagination(page, size);
        var result = adminAuditRepository.findAll(
            PageRequest.of(request.getPageNumber(), request.getPageSize(), Sort.by("sequence").descending())
        );
        return new PageDTO<>(
            result
                .stream()
                .map(e -> new AdminAuditDTO(e.getSequence(), e.getActor(), e.getSubject(), e.getAction(), e.getOccurred()))
                .toList(),
            result.getTotalElements(),
            page,
            size
        );
    }
}
