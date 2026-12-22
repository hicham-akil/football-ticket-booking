package com.backend.resale.dto;

import com.backend.order.enums.PaymentStatus;
import com.backend.resale.enums.ResaleListingStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ResaleListingResponse(
        Integer id,
        Integer ticketId,
        Integer matchId,
        String homeTeamName,
        String awayTeamName,
        LocalDateTime kickoffAt,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        Integer sellerId,
        Integer buyerId,
        BigDecimal price,
        ResaleListingStatus status,
        LocalDateTime reservedUntil,
        PaymentStatus paymentStatus,
        LocalDateTime paidAt,
        LocalDateTime transferredAt,
        LocalDateTime createdAt,
        String homeTeamCrestUrl,
        String awayTeamCrestUrl,
        String competitionName,
        String competitionCode,
        String stadiumCity,
        String stadiumName,
        BigDecimal originalPrice
) {
}
