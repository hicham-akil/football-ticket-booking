package com.backend.repositories;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Match;

public interface MatchRepository extends JpaRepository<Match, Integer> {
    Optional<Match> findByApiId(Integer apiId);
    List<Match> findByPublishedTrueAndKickoffAtAfterOrderByKickoffAt(LocalDateTime after);
}