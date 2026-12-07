package com.backend.comptition.repositorie;

import com.backend.comptition.entity.Competition;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Locale;
import java.util.Optional;

public interface CompetitionRepository
        extends JpaRepository<Competition, Integer> {

    Optional<Competition> findByCode(String code);

    boolean existsByCode(String code);

    boolean existsByName(String name);

    Optional<Competition> findByName(String name);
}