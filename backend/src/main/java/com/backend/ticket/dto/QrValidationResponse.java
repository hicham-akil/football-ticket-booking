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
        TicketStatus status,
        Code code
) {
    public enum Code {
        CHECKED_IN, ALREADY_USED, MATCH_NOT_FOUND, WRONG_MATCH, INVALID_QR, REPLACED_QR,
        MATCH_CANCELLED, TICKET_INACTIVE, ADMISSION_DENIED
    }

    public static QrValidationResponse refused(Code code, String message) {
        return new QrValidationResponse(false, message, null, null, null, null, null, null, code);
    }
}
