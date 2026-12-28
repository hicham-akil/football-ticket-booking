package com.backend;

import com.backend.match.sync.dto.SyncReport;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import com.backend.zone.service.ZoneSeeder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {"app.seed.zones=true", "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="})
class ZoneSeederIntegrationTest {
    @Autowired ZoneSeeder seeder;
    @Autowired StadiumRepository stadiums;
    @Autowired ZoneRepository zones;
    @Autowired ApplicationEventPublisher events;
    @Autowired JdbcTemplate jdbc;

    @Test
    void fillsOnlyEmptyVenuesAndHandlesConcurrentAndRepeatedRuns() throws Exception {
        var manual = stadiums.save(Stadium.create("Custom Park", "Test", "England"));
        var custom = zones.save(Zone.create(manual, "Local", 2, 7));
        var empty = stadiums.save(Stadium.create("Empty Park", null, "England"));
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(seeder::seed);
            var second = pool.submit(seeder::seed);
            first.get(20, TimeUnit.SECONDS);
            second.get(20, TimeUnit.SECONDS);
        }
        var original = zones.findByStadiumIdOrderByNameAsc(empty.getId());
        assertThat(original).hasSize(4).allMatch(z -> z.getRowCount() == 10 && z.getSeatsPerRow() == 20);
        var later = stadiums.save(Stadium.create("Imported Park", null, "England"));
        events.publishEvent(new SyncReport(Instant.now(), 1, 1, 0, 0, false));
        seeder.seed();
        assertThat(zones.findByStadiumIdOrderByNameAsc(later.getId())).hasSize(4);
        assertThat(zones.findByStadiumIdOrderByNameAsc(empty.getId())).extracting(Zone::getId)
                .containsExactlyElementsOf(original.stream().map(Zone::getId).toList());
        assertThat(zones.findByStadiumIdOrderByNameAsc(manual.getId())).extracting(Zone::getId)
                .containsExactly(custom.getId());
        assertThat(stadiums.count()).isEqualTo(3);
        for (String table : java.util.List.of("users", "teams", "matches", "seats", "orders", "tickets", "resale_listings")) {
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Long.class)).as(table).isZero();
        }
    }
}
