// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest;

import city.draco.baccaraco.security.AuthoritiesConstants;
import city.draco.baccaraco.service.AdminService;
import city.draco.baccaraco.service.dto.AccountStatusDTO;
import city.draco.baccaraco.service.dto.AdminAuditDTO;
import city.draco.baccaraco.service.dto.AdminSummaryDTO;
import city.draco.baccaraco.service.dto.AdminUserDTO;
import city.draco.baccaraco.service.dto.LedgerCheckDTO;
import city.draco.baccaraco.service.dto.PageDTO;
import java.security.Principal;
import org.springframework.security.access.annotation.Secured;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Secured(AuthoritiesConstants.ADMIN)
@RequestMapping("/api/admin")
public class AdminResource {

    private final AdminService adminService;

    public AdminResource(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/summary")
    public AdminSummaryDTO summary(Principal principal) {
        return adminService.summary(principal.getName());
    }

    @GetMapping("/accounts")
    public PageDTO<AdminUserDTO> accounts(
        Principal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return adminService.players(principal.getName(), page, size);
    }

    @PatchMapping("/accounts/{name}")
    public AdminUserDTO update(Principal principal, @PathVariable String name, @RequestBody AccountStatusDTO input) {
        return adminService.active(principal.getName(), name, input.active());
    }

    @GetMapping("/accounts/{name}/check")
    public LedgerCheckDTO check(Principal principal, @PathVariable String name) {
        return adminService.check(principal.getName(), name);
    }

    @GetMapping("/audit")
    public PageDTO<AdminAuditDTO> audit(
        Principal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return adminService.audit(principal.getName(), page, size);
    }
}
