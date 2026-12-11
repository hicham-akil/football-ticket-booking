package com.backend.seat.repository;

import com.backend.seat.entity.Seat;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SeatRepository extends JpaRepository<Seat, Integer> {

    boolean existsByMatchId(Integer matchId);

    boolean existsByZoneId(Integer zoneId);

    long countByMatchId(Integer matchId);
}