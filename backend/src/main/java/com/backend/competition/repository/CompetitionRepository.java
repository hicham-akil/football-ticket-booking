package com.backend.competition.repository;

import com.backend.competition.entity.Competition;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CompetitionRepository
        extends JpaRepository<Competition, Integer> {

    Optional<Competition> findByCode(String code);

    boolean existsByCode(String code);

    boolean existsByName(String name);

    Optional<Competition> findByName(String name);

    @Query("""
            SELECT c FROM Competition c
            WHERE (:country IS NULL OR LOWER(c.country) LIKE LOWER(CONCAT('%', :country, '%')))
              AND (:name IS NULL OR LOWER(c.name) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:code IS NULL OR LOWER(c.code) = LOWER(:code))
            """)
    Page<Competition> findByFilters(@Param("country") String country,
                                    @Param("code") String code,
                                    @Param("name") String name,
                                    Pageable pageable);
}