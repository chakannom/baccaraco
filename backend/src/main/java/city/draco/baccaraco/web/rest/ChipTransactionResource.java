// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest;

import city.draco.baccaraco.service.BaccaratService;
import city.draco.baccaraco.service.dto.ChipTransactionDTO;
import city.draco.baccaraco.service.dto.PageDTO;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ledger")
public class ChipTransactionResource {

    private final BaccaratService baccaratService;

    public ChipTransactionResource(BaccaratService baccaratService) {
        this.baccaratService = baccaratService;
    }

    @GetMapping
    public PageDTO<ChipTransactionDTO> transactions(
        Principal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return baccaratService.ledger(principal.getName(), page, size);
    }
}
