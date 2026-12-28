package com.backend.order.service;

import org.junit.jupiter.api.Test;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.mockito.ArgumentCaptor;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class BookingEmailTest {
    @Test void addressesBuyerAndToleratesUnavailableSmtp() {
        var sender = mock(JavaMailSender.class);
        var email = new BookingEmail(sender, "sender@example.com");
        var event = new BookingConfirmed("buyer@example.com", "Resale #8", "Paid: 250.00 DH");
        email.send(event);
        var capture = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(capture.capture());
        assertThat(capture.getValue().getTo()).containsExactly(event.recipient());
        assertThat(capture.getValue().getSubject()).contains(event.reference());
        assertThat(capture.getValue().getText()).isEqualTo(event.summary());
        doThrow(new MailSendException("offline")).when(sender).send(any(SimpleMailMessage.class));
        email.send(event);
    }
}
