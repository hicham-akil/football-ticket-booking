package com.backend.order.dto.order;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CreateOrderRequest(
        @NotNull(message = "Match id is required")
        Integer matchId,

        @NotEmpty(message = "At least one seat id is required")
        @Size(max = 10, message = "Cannot order more than 10 seats at once")
        List<@NotNull(message = "Seat id cannot be null") Integer> seatIds
) {
}
