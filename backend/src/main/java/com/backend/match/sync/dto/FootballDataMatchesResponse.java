package com.backend.match.sync.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.time.Instant;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record FootballDataMatchesResponse(
        List<ApiMatch> matches
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ApiMatch(
            Integer id,
            Instant utcDate,
            String status,
            Integer matchday,
            Instant lastUpdated,
            ApiTeamRef homeTeam,
            ApiTeamRef awayTeam
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ApiTeamRef(
            Integer id,
            String name
    ) {}
}
