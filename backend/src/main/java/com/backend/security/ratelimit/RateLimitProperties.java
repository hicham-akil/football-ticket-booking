package com.backend.security.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.security.rate-limit")
public record RateLimitProperties(
        Boolean enabled,
        Integer maxRequests,
        Duration window
) {
    public RateLimitProperties {
        if (enabled == null) {
            enabled = true;
        }
        if (maxRequests == null || maxRequests <= 0) {
            maxRequests = 10;
        }
        if (window == null || window.isNegative() || window.isZero()) {
            window = Duration.ofMinutes(1);
        }
    }
}
