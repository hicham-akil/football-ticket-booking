package com.backend.match.sync;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app.football-data")
public record FootballDataProperties(
        String baseUrl,
        String token,
        int season,
        List<String> competitions,
        long requestDelayMs,
        int syncIntervalDays,
        boolean syncOnStartupIfEmpty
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
    }
}
