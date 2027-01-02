package com.backend.common.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class BookingConflict extends ResponseStatusException {
    public enum Code {
        TICKET_LIMIT, SALES_PAUSED, BOOKING_CLOSED, SEAT_UNAVAILABLE, PRICE_CHANGED,
        HOLD_EXISTS, ORDER_EXPIRED, ORDER_ALREADY_PAID, PAYMENT_REFERENCE_USED,
        OWN_LISTING, LISTING_UNAVAILABLE
    }

    private final Code code;

    public BookingConflict(Code code, String message) {
        super(HttpStatus.CONFLICT, message);
        this.code = code;
    }

    public Code code() {
        return code;
    }
}
