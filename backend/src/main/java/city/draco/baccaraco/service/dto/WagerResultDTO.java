// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.math.BigDecimal;

public record WagerResultDTO(String bet, long stake, String result, BigDecimal returned) {}
