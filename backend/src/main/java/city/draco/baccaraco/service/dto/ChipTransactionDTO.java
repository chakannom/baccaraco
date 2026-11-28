// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ChipTransactionDTO(long id, String type, BigDecimal change, BigDecimal balance, String round, Instant at) {}
