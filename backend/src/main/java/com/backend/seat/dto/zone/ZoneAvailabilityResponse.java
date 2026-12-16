package com.backend.seat.dto.zone;

import java.math.BigDecimal;

public record ZoneAvailabilityResponse(
        Integer zoneId,
        String zoneName,
        BigDecimal price,
        long totalSeats,
        long availableSeats,
        long lockedSeats,
        long soldSeats
) {
}
