package com.backend.competition.repository;

import com.backend.competition.entity.Competition;
import com.backend.common.response.NameOption;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface CompetitionRepository
        extends JpaRepository<Competition, Integer> {

    Page<NameOption> findAllProjectedBy(Pageable pageable);

    Optional<Competition> findByCode(String code);

    boolean existsByCode(String code);

    boolean existsByName(String name);

    Optional<Competition> findByName(String name);

    @Query("""
            SELECT c FROM Competition c
            WHERE (:country IS NULL OR LOWER(c.country) LIKE LOWER(CONCAT('%', :country, '%')))
              AND (:name IS NULL OR LOWER(c.name) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:code IS NULL OR LOWER(c.code) = LOWER(:code))
              AND (:search IS NULL
                   OR LOCATE(LOWER(:search), LOWER(c.name)) > 0
                   OR LOCATE(LOWER(:search), LOWER(c.code)) > 0
                   OR LOCATE(LOWER(:search), LOWER(c.country)) > 0)
            """)
    Page<Competition> findByFilters(@Param("country") String country,
                                    @Param("code") String code,
                                    @Param("name") String name,
                                    @Param("search") String search,
                                    Pageable pageable);
}