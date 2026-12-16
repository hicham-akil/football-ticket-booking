package com.backend.seat.dto.seat;

import com.backend.seat.enums.SeatStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record SeatResponse(
        Integer id,
        Integer matchId,
        Integer zoneId,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        BigDecimal price,
        SeatStatus status,
        LocalDateTime lockExpiresAt
) {
}
