// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.util.List;

public record WagerDTO(String bet, Long stake, String command, List<WagerLineDTO> wagers) {}
