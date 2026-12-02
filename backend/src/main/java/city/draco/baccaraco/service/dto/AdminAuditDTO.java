// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.time.Instant;

public record AdminAuditDTO(long id, String actor, String subject, String action, Instant at) {}
