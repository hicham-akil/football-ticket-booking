package com.backend.match.sync.dto;

import java.time.Instant;

public record SyncReport(
        Instant syncedAt,
        int competitionsProcessed,
        int teamsUpserted,
        int matchesUpserted,
        int matchesSkipped,
        boolean skippedDueToMissingToken,
        java.util.List<String> failedCompetitions
) {
    public SyncReport(Instant syncedAt, int competitionsProcessed, int teamsUpserted,
                      int matchesUpserted, int matchesSkipped, boolean skippedDueToMissingToken) {
        this(syncedAt, competitionsProcessed, teamsUpserted, matchesUpserted, matchesSkipped,
                skippedDueToMissingToken, java.util.List.of());
    }
}
