package com.backend.user.repository;

import com.backend.user.enums.Role;
import com.backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.List;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

public interface UserRepository extends JpaRepository<User, Integer> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.role = :role order by u.id")
    List<User> lockByRole(@Param("role") Role role);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findLockedById(Integer id);

    // Recheck the role under the same lock used for ticket limits and payment.
    default User lockSupporter(Integer id) {
        var user = findLockedById(id).orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.NOT_FOUND, "User not found"));
        if (user.getRole() != Role.SUPPORTER)
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "A supporter account is required");
        return user;
    }

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findLockedByEmail(String email);

    @Query("""
            SELECT u FROM User u
            WHERE (:name IS NULL OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', :name, '%'))
                   OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', :name, '%'))
                   OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:role IS NULL OR u.role = :role)
              AND (:search IS NULL
                   OR LOCATE(LOWER(:search), LOWER(u.firstName)) > 0
                   OR LOCATE(LOWER(:search), LOWER(u.lastName)) > 0
                   OR LOCATE(LOWER(:search), LOWER(u.email)) > 0
                   OR LOCATE(LOWER(:search), LOWER(u.phone)) > 0
                   OR LOCATE(LOWER(:search), LOWER(CONCAT(u.firstName, ' ', u.lastName))) > 0)
            """)
    Page<User> findByFilters(@Param("name") String name,
                             @Param("role") Role role,
                             @Param("search") String search,
                             Pageable pageable);
}
