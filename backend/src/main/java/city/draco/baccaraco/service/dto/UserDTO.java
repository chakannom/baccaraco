// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record UserDTO(String name, boolean administrator, BigDecimal balance, Instant joined) {}
