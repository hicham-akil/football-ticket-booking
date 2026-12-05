package com.backend.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Team;

public interface TeamRepository extends JpaRepository<Team, Integer> {
    Optional<Team> findByApiId(Integer apiId);
}