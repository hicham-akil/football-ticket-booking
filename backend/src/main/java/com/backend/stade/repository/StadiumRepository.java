package com.backend.stade.repository;

import com.backend.stade.entity.Stadium;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StadiumRepository extends JpaRepository<Stadium, Integer> {

    Optional<Stadium> findByCountryAndName(String country, String name);
}
