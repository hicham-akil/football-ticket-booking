package com.backend.order.dto.order;

import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record OrderResponse(
        Integer id,
        Integer userId,
        Integer matchId,
        String homeTeamName,
        String awayTeamName,
        LocalDateTime kickoffAt,
        OrderStatus status,
        BigDecimal totalAmount,
        PaymentStatus paymentStatus,
        String paymentReference,
        LocalDateTime orderedAt,
        LocalDateTime paidAt,
        LocalDateTime cancelledAt,
        LocalDateTime refundedAt,
        List<OrderItemResponse> items,
        String homeTeamCrestUrl,
        String awayTeamCrestUrl,
        String competitionName,
        String competitionCode,
        String stadiumCity,
        String stadiumName,
        LocalDateTime expiresAt,
        BigDecimal refundAmount
) {
}
