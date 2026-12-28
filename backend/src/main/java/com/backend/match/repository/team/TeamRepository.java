package com.backend.match.repository.team;

import com.backend.match.entity.Team;
import com.backend.common.response.NameOption;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface TeamRepository extends JpaRepository<Team, Integer> {

    Page<NameOption> findAllProjectedBy(Pageable pageable);

    Optional<Team> findByApiId(Integer apiId);

    @Override
    @EntityGraph(attributePaths = {"stadium"})
    Page<Team> findAll(Pageable pageable);

    @EntityGraph(attributePaths = {"stadium"})
    @Query("""
            SELECT t FROM Team t
            WHERE (:name IS NULL OR LOWER(t.name) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:stadiumId IS NULL OR t.stadium.id = :stadiumId)
            """)
    Page<Team> findByFilters(@Param("name") String name,
                             @Param("stadiumId") Integer stadiumId,
                             Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"stadium"})
    Optional<Team> findById(Integer id);
}
