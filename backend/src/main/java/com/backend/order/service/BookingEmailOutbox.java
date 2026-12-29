package com.backend.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = {"spring.mail.host", "footpass.recovery.from"})
public class BookingEmailOutbox {
    private final JdbcTemplate jdbc;
    private final BookingEmail sender;

    // A successful purchase and its confirmation are committed together.
    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    public void enqueue(BookingConfirmed event) {
        jdbc.update("""
                INSERT INTO booking_email(reference, recipient, summary)
                VALUES (?,?,?) ON DUPLICATE KEY UPDATE reference=reference
                """, event.reference(), event.recipient(), event.summary());
    }

    @Async
    @Scheduled(fixedDelayString = "${app.email.interval:15s}")
    public void deliver() {
        record Pending(BookingConfirmed message, int attempts) {}
        var due = jdbc.query("""
                SELECT reference, recipient, summary, attempts FROM booking_email
                WHERE sent_at IS NULL AND due_at <= UTC_TIMESTAMP() AND attempts < 5
                ORDER BY due_at, reference LIMIT 20
                """, (rs, row) -> new Pending(new BookingConfirmed(rs.getString("recipient"),
                rs.getString("reference"), rs.getString("summary")), rs.getInt("attempts")));
        for (var item : due) {
            var message = item.message();
            // Claim without holding DB locks across SMTP. A crash leaves a bounded retry.
            int claimed = jdbc.update("""
                    UPDATE booking_email SET attempts=attempts+1,
                        due_at=TIMESTAMPADD(MINUTE, ?, UTC_TIMESTAMP())
                    WHERE reference=? AND attempts=? AND sent_at IS NULL AND due_at<=UTC_TIMESTAMP()
                    """, 1 << item.attempts(), message.reference(), item.attempts());
            if (claimed == 0) continue;
            if (sender.send(message)) {
                jdbc.update("""
                        UPDATE booking_email SET sent_at=UTC_TIMESTAMP(), recipient=NULL, summary=NULL
                        WHERE reference=? AND sent_at IS NULL
                        """, message.reference());
            } else if (item.attempts() == 4) {
                jdbc.update("UPDATE booking_email SET recipient=NULL, summary=NULL WHERE reference=?", message.reference());
            }
        }
    }
}
