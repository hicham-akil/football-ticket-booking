package com.backend.match.sync.properties;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "app.football-data")
public record FootballDataProperties(
        String baseUrl,
        String token,
        int season,
        List<String> competitions,
        long requestDelayMs,
        int syncIntervalDays,
        boolean syncOnStartupIfEmpty,
        Duration connectTimeout,
        Duration readTimeout
) {
    public FootballDataProperties {
        if (baseUrl == null || baseUrl.isBlank()) {
            baseUrl = "https://api.football-data.org/v4";
        }
        if (competitions == null || competitions.isEmpty()) {
            competitions = List.of("PL", "PD", "BL1", "SA", "FL1");
        }
        if (requestDelayMs <= 0) {
            requestDelayMs = 6500L;
        }
        if (syncIntervalDays <= 0) {
            syncIntervalDays = 7;
        }
        if (connectTimeout == null || connectTimeout.isNegative() || connectTimeout.isZero()) {
            connectTimeout = Duration.ofSeconds(5);
        }
        if (readTimeout == null || readTimeout.isNegative() || readTimeout.isZero()) {
            readTimeout = Duration.ofSeconds(15);
        }
    }

    public int seasonAt(java.time.LocalDate today) {
        return season > 0 ? season : today.getYear() - (today.getMonthValue() < 7 ? 1 : 0);
    }
}
