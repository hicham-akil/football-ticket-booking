package com.backend.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Zone;

public interface ZoneRepository extends JpaRepository<Zone, Integer> {
    List<Zone> findByStadiumId(Integer stadiumId);
}