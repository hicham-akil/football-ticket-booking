package com.backend.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.backend.entities.Seat;
import com.backend.enums.SeatStatus;

public interface SeatRepository extends JpaRepository<Seat, Integer> {
    List<Seat> findByMatchId(Integer matchId);
    long countByMatchIdAndStatus(Integer matchId, SeatStatus status);
}