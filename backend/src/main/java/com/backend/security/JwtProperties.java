package com.backend.security;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;

@Validated
@ConfigurationProperties(prefix = "jwt")
public record JwtProperties(
        @NotBlank(message = "JWT_SECRET must be set") String secret,
        Duration expiration) {

    public JwtProperties {
        if (expiration == null) {
            expiration = Duration.ofMinutes(15);
        }
    }
}
