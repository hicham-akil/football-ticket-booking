package com.backend.match.sync.dto;

import java.time.Instant;

public record SyncReport(
        Instant syncedAt,
        int competitionsProcessed,
        int teamsUpserted,
        int matchesUpserted,
        int matchesSkipped,
        boolean skippedDueToMissingToken
) {
}
