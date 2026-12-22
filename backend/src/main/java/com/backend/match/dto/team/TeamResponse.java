package com.backend.match.dto.team;

public record TeamResponse(
        Integer id,
        Integer apiId,
        String name,
        String shortName,
        String tla,
        String crestUrl,
        String venueName,
        Integer stadiumId,
        String stadiumName,
        String flagKey
) {
}
