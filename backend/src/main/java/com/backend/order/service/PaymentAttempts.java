package com.backend.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class PaymentAttempts {
    private final JdbcTemplate jdbc;

    // Same transaction as fulfillment. The unique key survives replacement of a
    // declined reference and expiry of a buyer's reservation.
    public void record(String channel, String reference, int target, int buyer, BigDecimal amount, boolean accepted) {
        try {
            jdbc.update("""
                    INSERT INTO payment_attempts(channel, payment_reference, target_id, buyer_id, amount, accepted)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """, channel, reference, target, buyer, amount, accepted);
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment reference already used", duplicate);
        }
    }
}
