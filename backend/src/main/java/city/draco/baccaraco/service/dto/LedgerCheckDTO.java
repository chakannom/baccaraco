// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;

public record LedgerCheckDTO(String name, BigDecimal balance, BigDecimal ledgerBalance, boolean consistent) {}
