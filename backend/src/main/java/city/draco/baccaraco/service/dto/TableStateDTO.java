// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record TableStateDTO(BigDecimal balance, GameRoundDTO pending, GameRoundDTO previous, Instant refillAt) {}
