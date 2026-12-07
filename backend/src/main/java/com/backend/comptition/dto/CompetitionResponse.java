package com.backend.comptition.dto;

public record CompetitionResponse(
        Integer id,
        String code,
        String name,
        String country
) {}
