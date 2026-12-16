package com.backend.user.repository;

import com.backend.user.enums.Role;
import com.backend.user.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Integer> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    long countByRole(Role role);

    @Query("""
            SELECT u FROM User u
            WHERE (:name IS NULL OR LOWER(u.firstName) LIKE LOWER(CONCAT('%', :name, '%'))
                   OR LOWER(u.lastName) LIKE LOWER(CONCAT('%', :name, '%'))
                   OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:role IS NULL OR u.role = :role)
            """)
    Page<User> findByFilters(@Param("name") String name,
                             @Param("role") Role role,
                             Pageable pageable);
}
