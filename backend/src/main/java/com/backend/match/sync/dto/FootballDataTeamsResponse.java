package com.backend.match.sync.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record FootballDataTeamsResponse(
        List<ApiTeam> teams
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ApiTeam(
            Integer id,
            String name,
            String shortName,
            String tla,
            String crest,
            String venue,
            ApiArea area
    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ApiArea(
            Integer id,
            String name
    ) {}
}
