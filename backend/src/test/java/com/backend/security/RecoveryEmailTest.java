package com.backend.security;

import com.backend.auth.service.SmtpRecoveryEmail;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class RecoveryEmailTest {
    @Test
    void sendsOnlyToTheAccountAddress() {
        var sender = mock(JavaMailSender.class);
        new SmtpRecoveryEmail(sender, "support@example.com").send("fan@example.com", "test-code");
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(message.capture());
        assertThat(message.getValue().getFrom()).isEqualTo("support@example.com");
        assertThat(message.getValue().getTo()).containsExactly("fan@example.com");
        assertThat(message.getValue().getText()).contains("test-code", "15 minutes");
    }
}
