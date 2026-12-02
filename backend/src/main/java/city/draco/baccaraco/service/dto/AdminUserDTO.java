// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminUserDTO(String name, boolean active, boolean administrator, BigDecimal balance, Instant joined) {}
