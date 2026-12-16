package com.backend.seat.dto.seat;

import java.time.LocalDateTime;
import java.util.List;

public record SeatLockResponse(
        Integer matchId,
        LocalDateTime lockExpiresAt,
        List<SeatResponse> seats
) {
}
