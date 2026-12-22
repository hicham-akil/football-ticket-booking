package com.backend.stadium.dto;

import java.time.LocalDateTime;

public record StadiumResponse(
        Integer id,
        String name,
        String city,
        String country,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        String flagKey
) {
}
