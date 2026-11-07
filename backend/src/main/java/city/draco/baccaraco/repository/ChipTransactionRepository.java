// SPDX-License-Identifier: MIT
package city.draco.baccaraco.repository;

import city.draco.baccaraco.domain.ChipTransaction;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ChipTransactionRepository extends JpaRepository<ChipTransaction, Long> {
    Optional<ChipTransaction> findByCommandKey(String key);
    Page<ChipTransaction> findByOwnerOrderBySequenceDesc(String owner, Pageable page);

    @Query("select coalesce(sum(e.delta), 0) from ChipTransaction e where e.owner = :owner")
    BigDecimal sum(@Param("owner") String owner);
}
