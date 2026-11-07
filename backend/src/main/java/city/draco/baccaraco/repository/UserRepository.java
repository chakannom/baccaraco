// SPDX-License-Identifier: MIT
package city.draco.baccaraco.repository;

import city.draco.baccaraco.domain.User;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from User a where a.name = :name")
    Optional<User> acquire(@Param("name") String name);
}
