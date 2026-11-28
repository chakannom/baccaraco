// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest;

import city.draco.baccaraco.domain.enumeration.BetType;
import city.draco.baccaraco.service.BaccaratService;
import city.draco.baccaraco.service.dto.CommandDTO;
import city.draco.baccaraco.service.dto.GameRoundDTO;
import city.draco.baccaraco.service.dto.PageDTO;
import city.draco.baccaraco.service.dto.TableStateDTO;
import city.draco.baccaraco.service.dto.WagerDTO;
import java.security.Principal;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class GameRoundResource {

    private final BaccaratService baccaratService;

    public GameRoundResource(BaccaratService baccaratService) {
        this.baccaratService = baccaratService;
    }

    @GetMapping("/rules")
    public Map<String, Object> rules() {
        return Map.of(
            "initialBalance",
            1000,
            "maximumStake",
            BaccaratService.MAX_STAKE,
            "shoeDecks",
            8,
            "refillSeconds",
            3600,
            "bets",
            BetType.values(),
            "bankerProfit",
            "95%, exact to 0.01 chips",
            "currency",
            "practice chips",
            "shoeProcedure",
            "Opening card plus rank-count burn (10/J/Q/K=10); cut 14 cards from the end; one final round after cut",
            "multipleWagers",
            true
        );
    }

    @GetMapping("/table")
    public TableStateDTO table(Principal principal) {
        return baccaratService.table(principal.getName());
    }

    @PostMapping("/wagers")
    public GameRoundDTO reserve(Principal principal, @RequestBody WagerDTO input) {
        return baccaratService.reserve(principal.getName(), input);
    }

    @PostMapping("/wagers/{id}/deal")
    public GameRoundDTO deal(Principal principal, @PathVariable String id) {
        return baccaratService.deal(principal.getName(), id);
    }

    @PostMapping("/wagers/{id}/cancel")
    public GameRoundDTO cancel(Principal principal, @PathVariable String id) {
        return baccaratService.cancel(principal.getName(), id);
    }

    @GetMapping("/wagers/{id}")
    public GameRoundDTO round(Principal principal, @PathVariable String id) {
        return baccaratService.round(principal.getName(), id);
    }

    @PostMapping("/refill")
    public TableStateDTO refill(Principal principal, @RequestBody CommandDTO input) {
        return baccaratService.refill(principal.getName(), input.command());
    }

    @GetMapping("/rounds")
    public PageDTO<GameRoundDTO> history(
        Principal principal,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size
    ) {
        return baccaratService.history(principal.getName(), page, size);
    }
}
