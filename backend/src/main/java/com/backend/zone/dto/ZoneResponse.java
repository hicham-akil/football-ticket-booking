package com.backend.zone.dto;

public record ZoneResponse(

        Integer id,
        Integer stadiumId,
        String name,
        Integer rowCount,
        Integer seatsPerRow,
        Integer totalSeats,
        com.backend.zone.entity.Zone.Category category
) {}
