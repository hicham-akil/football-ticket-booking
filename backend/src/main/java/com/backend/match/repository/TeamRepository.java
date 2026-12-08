package com.backend.match.repository;

import com.backend.match.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TeamRepository extends JpaRepository<Team, Integer> {

    Optional<Team> findByApiId(Integer apiId);
}
