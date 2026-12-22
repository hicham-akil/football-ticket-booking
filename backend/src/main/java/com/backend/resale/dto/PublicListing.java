package com.backend.resale.dto;

import com.backend.resale.enums.ResaleListingStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

// Explicit allowlist shared by public collection and detail reads.
public record PublicListing(
        Integer id,
        Integer matchId,
        String homeTeamName,
        String awayTeamName,
        LocalDateTime kickoffAt,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        BigDecimal price,
        ResaleListingStatus status,
        LocalDateTime createdAt,
        String homeTeamCrestUrl,
        String awayTeamCrestUrl,
        String competitionName,
        String competitionCode,
        String stadiumCity,
        String stadiumName,
        BigDecimal originalPrice
) {}
