package com.backend.match.repository.match;

import com.backend.match.entity.Match;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;

public interface MatchRepository extends JpaRepository<Match, Integer>, JpaSpecificationExecutor<Match> {

    record MatchOption(Integer id, String homeTeamName, String awayTeamName) {}

    @org.springframework.data.jpa.repository.Query("""
            select m.id, m.homeTeam.name, m.awayTeam.name from Match m
            where m.published = true and m.kickoffAt > :now
              and m.status in ('SCHEDULED', 'TIMED')
            order by m.kickoffAt, m.id
            """)
    Page<MatchOption> findPublicOptions(java.time.LocalDateTime now, Pageable pageable);

    Optional<Match> findByApiId(Integer apiId);

    @Override
    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findAll(Specification<Match> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Optional<Match> findWithDetailsById(Integer id);
}