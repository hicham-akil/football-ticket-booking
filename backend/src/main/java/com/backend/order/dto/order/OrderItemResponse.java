package com.backend.order.dto.order;

import java.math.BigDecimal;

public record OrderItemResponse(
        Integer id,
        Integer seatId,
        Integer zoneId,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        BigDecimal price
) {
}
