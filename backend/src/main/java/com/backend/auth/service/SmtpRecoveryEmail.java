package com.backend.auth.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = {"spring.mail.host", "footpass.recovery.from"})
public class SmtpRecoveryEmail implements RecoveryEmail {
    private final JavaMailSender mail;
    private final String sender;

    public SmtpRecoveryEmail(JavaMailSender mail, @Value("${footpass.recovery.from}") String sender) {
        this.mail = mail;
        this.sender = sender;
    }

    @Override
    public void send(String recipient, String code) {
        var message = new SimpleMailMessage();
        message.setFrom(sender);
        message.setTo(recipient);
        message.setSubject("Reset your FootPass password");
        message.setText("Enter this code in FootPass within 15 minutes to reset your password:\n\n"
                + code + "\n\nNever share this code. If you did not request it, ignore this message.");
        mail.send(message);
    }
}
