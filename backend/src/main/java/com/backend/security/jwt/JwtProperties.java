package com.backend.security.jwt;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;

@Validated
@ConfigurationProperties(prefix = "jwt")
public record JwtProperties(
        @NotBlank(message = "JWT_SECRET must be set") String secret,
        Duration expiration,
        Duration refreshExpiration) {

    public JwtProperties {
        if (expiration == null) {
            expiration = Duration.ofMinutes(15);
        }
        if (refreshExpiration == null) {
            refreshExpiration = Duration.ofDays(7);
        }
    }
}
