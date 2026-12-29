package com.backend.match.dto.match;

import com.backend.match.enums.MatchStatus;

import java.time.LocalDateTime;

public record MatchResponse(
        Integer id,
        String competitionCode,
        String competitionName,
        Integer season,
        Integer matchday,
        String homeTeamName,
        String homeTeamShortName,
        String homeTeamCrestUrl,
        String awayTeamName,
        String awayTeamShortName,
        String awayTeamCrestUrl,
        String stadiumName,
        String stadiumCity,
        String stadiumCountry,
        LocalDateTime kickoffAt,
        MatchStatus status,
        boolean published,
        Integer stadiumId,
        int maxTicketsPerUser,
        boolean bookable,
        java.math.BigDecimal fromPrice,
        long availableSeats,
        String publicationStatus,
        String flagKey,
        boolean salesPaused
) {
}
