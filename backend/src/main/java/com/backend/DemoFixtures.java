package com.backend;

import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.service.match.MatchAdminService;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.backend.match.service.match.MatchPricing;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

@Component
@Profile("demo & !prod & !production")
@RequiredArgsConstructor
class DemoFixtures implements ApplicationRunner {

    private final Environment environment;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final CompetitionRepository competitions;
    private final StadiumRepository stadiums;
    private final ZoneRepository zones;
    private final TeamRepository teams;
    private final MatchRepository matches;
    private final MatchAdminService publication;
    private final MatchPricing pricing;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // Check the actual connection, including overrides supplied by the deployment.
        Boolean allowed = jdbc.execute((ConnectionCallback<Boolean>) connection ->
                allowed(environment.getActiveProfiles(), connection.getMetaData().getURL(), connection.getCatalog()));
        if (!Boolean.TRUE.equals(allowed)) {
            throw new IllegalStateException("Demo fixtures require only the demo profile and local footpass_demo database");
        }
        seed();
    }

    static boolean allowed(String[] profiles, String url, String database) {
        return profiles.length == 1 && "demo".equals(profiles[0])
                && "footpass_demo".equals(database) && url != null
                && url.matches("jdbc:mysql://(localhost|127[.]0[.]0[.]1)(:[0-9]+)?/footpass_demo([?].*)?");
    }

    void seed() {
        var kickoff = LocalDateTime.now(clock).withHour(19).withMinute(0).withSecond(0).withNano(0);
        var codes = List.of("PL", "PD", "BL1", "SA", "FL1");
        var cities = List.of("London", "Madrid", "Berlin", "Rome", "Paris");
        for (int i = 0; i < codes.size(); i++) {
            int apiId = -1000 - i;
            if (matches.findByApiId(apiId).isPresent()) {
                continue;
            }

            var league = competitions.findByCode(codes.get(i)).orElseThrow();
            String city = cities.get(i);
            var venue = stadiums.save(Stadium.create("Demo " + city + " Park", city, league.getCountry()));
            var standard = zones.save(Zone.create(venue, "North Stand", 4, 12));
            var premium = zones.save(Zone.create(venue, "West Premium", 2, 8));
            premium.assignCategory(Zone.Category.PREMIUM);
            var home = teams.save(Team.create(apiId, city + " Rovers", "Rovers", "ROV", null, venue.getName(), venue));
            var away = teams.save(Team.create(apiId - 100, city + " Athletic", "Athletic", "ATH", null, null, null));
            var start = kickoff.plusDays(i + 1);
            var match = matches.saveAndFlush(Match.create(apiId, league, start.getYear(), 1,
                    home, away, venue, start, MatchStatus.SCHEDULED, null));
            var quote = pricing.preview(match.getId());
            var prices = quote.zonePrices().stream()
                    .map(line -> new PublishMatchRequest.ZonePrice(line.zoneId(), line.price())).toList();
            publication.publish(match.getId(), new PublishMatchRequest(prices, 4, quote.revision(),
                    List.of(standard.getId(), premium.getId())));
        }
    }
}
