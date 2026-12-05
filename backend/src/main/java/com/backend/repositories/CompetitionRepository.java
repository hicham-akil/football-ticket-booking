package com.backend.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Competition;

public interface CompetitionRepository extends JpaRepository<Competition, Integer> {
    Optional<Competition> findByCode(String code);
}