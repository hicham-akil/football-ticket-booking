package com.backend.competition.dto;

public record CompetitionResponse(
        Integer id,
        String code,
        String name,
        String country,
        String flagKey
) {}
