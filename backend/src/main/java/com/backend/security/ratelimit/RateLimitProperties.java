package com.backend.security.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.security.rate-limit")
public record RateLimitProperties(
        Boolean enabled,
        Integer maxRequests,
        java.util.Map<String, Integer> limits,
        Duration window
) {
    public int limit(String path) {
        return limits.getOrDefault(path.substring(path.lastIndexOf('/') + 1), maxRequests);
    }

    public RateLimitProperties {
        limits = limits == null ? java.util.Map.of() : java.util.Map.copyOf(limits);
        if (limits.values().stream().anyMatch(limit -> limit < 1))
            throw new IllegalArgumentException("Authentication limits must be positive");
        if (enabled == null) {
            enabled = true;
        }
        if (maxRequests == null || maxRequests <= 0) {
            maxRequests = 10;
        }
        if (window == null || window.compareTo(Duration.ofSeconds(1)) < 0) {
            window = Duration.ofMinutes(1);
        }
    }
}
