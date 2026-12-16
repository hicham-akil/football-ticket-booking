package com.backend.seat.dto.seat;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record SeatLockRequest(
        @NotEmpty(message = "At least one seat id is required")
        @Size(max = 10, message = "Cannot lock more than 10 seats at once")
        List<@NotNull(message = "Seat id cannot be null") Integer> seatIds
) {
}
