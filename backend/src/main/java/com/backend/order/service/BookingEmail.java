package com.backend.order.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@lombok.extern.slf4j.Slf4j
@ConditionalOnProperty(name = {"spring.mail.host", "footpass.recovery.from"})
public class BookingEmail {
    private final JavaMailSender mail;
    private final String sender;

    public BookingEmail(JavaMailSender mail, @Value("${footpass.recovery.from}") String sender) {
        this.mail = mail;
        this.sender = sender;
    }

    boolean send(BookingConfirmed event) {
        var message = new SimpleMailMessage();
        message.setFrom(sender);
        message.setTo(event.recipient());
        message.setSubject("FootPass booking confirmed - " + event.reference());
        message.setText(event.summary());
        try {
            mail.send(message);
            return true;
        } catch (RuntimeException failure) {
            log.warn("Confirmation email failed for {} ({})", event.reference(), failure.getClass().getSimpleName());
            return false;
        }
    }
}
