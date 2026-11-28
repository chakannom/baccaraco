// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import city.draco.baccaraco.service.game.BaccaratRules;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record GameRoundDTO(
    String id,
    String bet,
    long stake,
    String status,
    String result,
    String winner,
    BigDecimal returned,
    BigDecimal balance,
    List<BaccaratRules.Card> player,
    List<BaccaratRules.Card> banker,
    Instant createdAt,
    Instant completedAt,
    List<WagerResultDTO> wagers
) {}
