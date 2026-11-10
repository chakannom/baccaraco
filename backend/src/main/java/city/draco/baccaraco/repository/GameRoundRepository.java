// SPDX-License-Identifier: MIT
package city.draco.baccaraco.repository;

import city.draco.baccaraco.domain.GameRound;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameRoundRepository extends JpaRepository<GameRound, String> {
    Optional<GameRound> findByCommandKey(String key);
    Page<GameRound> findByOwnerOrderByCreatedDescIdDesc(String owner, Pageable page);
    long countByState(String state);
}
