// SPDX-License-Identifier: MIT
package city.draco.baccaraco.repository;

import city.draco.baccaraco.domain.AdminAudit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdminAuditRepository extends JpaRepository<AdminAudit, Long> {}
