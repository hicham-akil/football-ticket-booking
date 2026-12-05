package com.backend.repositories;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Stadium;

public interface StadiumRepository extends JpaRepository<Stadium, Integer> {
    Optional<Stadium> findByCountryAndName(String country, String name);
}