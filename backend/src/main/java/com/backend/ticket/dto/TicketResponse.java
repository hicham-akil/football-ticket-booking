package com.backend.ticket.dto;

import com.backend.ticket.enums.TicketStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TicketResponse(
        Integer id,
        Integer orderId,
        Integer matchId,
        String homeTeamName,
        String awayTeamName,
        String stadiumName,
        LocalDateTime kickoffAt,
        Integer seatId,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        BigDecimal originalPrice,
        BigDecimal pricePaid,
        TicketStatus status,
        String qrToken,
        LocalDateTime createdAt,
        String homeTeamCrestUrl,
        String awayTeamCrestUrl,
        String competitionName,
        String competitionCode,
        String stadiumCity,
        BigDecimal refundAmount,
        LocalDateTime refundedAt,
        boolean resaleOpen
) {
}
