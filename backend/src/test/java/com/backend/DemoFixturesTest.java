package com.backend;

import com.backend.common.CountryFlags;
import com.backend.match.repository.match.MatchRepository;
import com.backend.seat.repository.SeatRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "app.football-data.sync-on-startup-if-empty=false",
        "app.football-data.token="
})
class DemoFixturesTest {
    @Autowired ApplicationContext context;
    @Autowired MatchRepository matches;
    @Autowired SeatRepository seats;

    @Test
    void onlyRunsOnAnExplicitLocalDemoDatabase() {
        assertThat(context.getBeansOfType(DemoFixtures.class)).isEmpty();
        String url = "jdbc:mysql://localhost:3307/footpass_demo?connectionTimeZone=UTC";
        String[] demo = {"demo"};
        assertThat(DemoFixtures.allowed(demo, url, "footpass_demo")).isTrue();
        for (String[] profiles : List.of(new String[0], new String[]{"prod"},
                new String[]{"demo", "production"}, new String[]{"demo", "prod"})) {
            assertThat(DemoFixtures.allowed(profiles, url, "footpass_demo")).isFalse();
        }
        assertThat(DemoFixtures.allowed(demo, url, "backend_db")).isFalse();
        assertThat(DemoFixtures.allowed(demo, url.replace("localhost", "remote"), "footpass_demo")).isFalse();
        assertThat(CountryFlags.key("Unmapped")).isNull();
        assertThat(CountryFlags.key("  Monaco ")).isEqualTo("mc");
    }

    @Test
    @Transactional
    void publishesAllFiveLeaguesOnceWithBookableInventory() {
        var demo = context.getAutowireCapableBeanFactory().createBean(DemoFixtures.class);
        long before = matches.count();
        demo.seed();
        demo.seed();
        assertThat(matches.count()).isEqualTo(before + 5);
        var flags = List.of("gb-eng", "es", "de", "it", "fr");
        for (int i = 0; i < flags.size(); i++) {
            var match = matches.findByApiId(-1000 - i).orElseThrow();
            assertThat(match.isPublished()).isTrue();
            assertThat(CountryFlags.key(match.getCompetition().getCountry())).isEqualTo(flags.get(i));
            assertThat(match.getStadium()).isEqualTo(match.getHomeTeam().getStadium());
            var row = seats.inventory(List.of(match.getId()), LocalDateTime.now()).getFirst();
            assertThat(row.getAvailableSeats()).isEqualTo(64);
            assertThat(row.getFromPrice()).isEqualByComparingTo(java.util.List.of("350", "250", "220", "200", "150").get(i));
        }
    }
}
