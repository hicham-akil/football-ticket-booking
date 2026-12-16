package com.backend.ticket.dto;

import com.backend.ticket.enums.TicketStatus;

public record QrValidationResponse(
        boolean valid,
        String message,
        Integer ticketId,
        Integer matchId,
        String zoneName,
        Integer seatRow,
        Integer seatNumber,
        TicketStatus status
) {
}
