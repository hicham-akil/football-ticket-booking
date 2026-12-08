package com.backend.competition.repository;

import com.backend.competition.entity.Competition;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CompetitionRepository
        extends JpaRepository<Competition, Integer> {

    Optional<Competition> findByCode(String code);

    boolean existsByCode(String code);

    boolean existsByName(String name);

    Optional<Competition> findByName(String name);
}