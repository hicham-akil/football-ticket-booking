package com.backend.match.repository;

import com.backend.match.entity.Match;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MatchRepository extends JpaRepository<Match, Integer> {

    Optional<Match> findByApiId(Integer apiId);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findAllByOrderByKickoffAtAsc(Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findByCompetitionCodeOrderByKickoffAtAsc(String competitionCode, Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findByPublishedOrderByKickoffAtAsc(boolean published, Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findByCompetitionCodeAndPublishedOrderByKickoffAtAsc(String competitionCode, boolean published, Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Optional<Match> findWithDetailsById(Integer id);
}
