package com.backend.match.service.match;

import com.backend.match.sync.dto.SyncReport;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class PricingRefresh {
    private final com.backend.common.JobLocks jobs;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final MatchPricing pricing;

    @Order(Ordered.LOWEST_PRECEDENCE)
    @EventListener({SyncReport.class, ApplicationReadyEvent.class})
    public void afterImport() {
        refresh(true);
    }

    @Scheduled(initialDelayString = "${app.pricing.refresh-ms}", fixedDelayString = "${app.pricing.refresh-ms}")
    public void refreshDemand() {
        try (var lease = jobs.tryAcquire("pricing")) {
            if (lease != null) refresh(false);
        }
    }

    private void refresh(boolean includeDrafts) {
        // One transaction per fixture. Do not hold locks across the catalogue.
        var ids = jdbc.queryForList("""
                SELECT m.id FROM matches m
                WHERE m.status IN ('SCHEDULED','TIMED') AND m.kickoff_at > ?
                  AND EXISTS (SELECT 1 FROM zones z WHERE z.stadium_id=m.stadium_id)
                  AND (? OR (m.is_published=1 AND EXISTS (
                        SELECT 1 FROM match_zone_prices p WHERE p.match_id=m.id AND p.manual_price IS NULL
                  )) OR EXISTS (
                        SELECT 1 FROM zones z LEFT JOIN match_zone_prices p ON p.zone_id=z.id AND p.match_id=m.id
                        WHERE z.stadium_id=m.stadium_id AND p.zone_id IS NULL AND m.is_published=0
                  ))
                ORDER BY m.id
                """, Integer.class, LocalDateTime.now(clock), includeDrafts);
        for (var id : ids) {
            try {
                pricing.refresh(id);
            } catch (RuntimeException ex) {
                log.warn("Could not refresh match {} prices. Will retry next cycle. Failure type {}", id, ex.getClass().getSimpleName());
            }
        }
    }
}
