package com.backend.zone.service;

import com.backend.match.sync.dto.SyncReport;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Component
@Profile("!demo & !prod & !production")
@ConditionalOnProperty(name = "app.seed.zones", havingValue = "true")
@RequiredArgsConstructor
public class ZoneSeeder {
    private final StadiumRepository stadiums;
    private final ZoneRepository zones;

    // Sample layout only. Even a single existing zone means the venue is managed manually.
    private static final List<String> STANDS = List.of("North Stand", "South Stand", "East Stand", "West Stand");

    // Startup sync runs asynchronously, so check again once its transactions have committed.
    @org.springframework.core.annotation.Order(0)
    @EventListener({ApplicationReadyEvent.class, SyncReport.class})
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void seed() {
        int count = 0;
        for (var stadium : stadiums.lockUnconfiguredStadiums()) {
            // Another instance could have completed the layout while we waited for the lock.
            if (zones.existsByStadiumId(stadium.getId())) continue;
            zones.saveAll(STANDS.stream().map(name -> Zone.create(stadium, name, 10, 20)).toList());
            count++;
        }
        log.info("Added starter zones to {} stadiums", count);
    }
}
