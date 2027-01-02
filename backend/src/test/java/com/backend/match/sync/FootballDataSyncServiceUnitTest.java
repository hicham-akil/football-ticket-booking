package com.backend.match.sync;

import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.sync.client.FootballDataClient;
import com.backend.match.sync.dto.FootballDataMatchesResponse;
import com.backend.match.sync.dto.FootballDataMatchesResponse.ApiMatch;
import com.backend.match.sync.dto.FootballDataMatchesResponse.ApiTeamRef;
import com.backend.match.sync.dto.FootballDataTeamsResponse;
import com.backend.match.sync.dto.SyncReport;
import com.backend.match.sync.properties.FootballDataProperties;
import com.backend.match.sync.service.FootballDataSyncService;
import com.backend.stadium.repository.StadiumRepository;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class FootballDataSyncServiceUnitTest {

    @Test
    void syncAllUpdatesMatchToFinishedWhenApiLastUpdatedChanges() {
        FootballDataClient client = mock(FootballDataClient.class);
        FootballDataProperties properties = new FootballDataProperties(
                "https://api.football-data.org/v4",
                "test-token",
                2026,
                List.of("PL"),
                1L,
                7,
                false,
                Duration.ofSeconds(5),
                Duration.ofSeconds(15)
        );
        CompetitionRepository competitionRepo = mock(CompetitionRepository.class);
        StadiumRepository stadiumRepo = mock(StadiumRepository.class);
        TeamRepository teamRepo = mock(TeamRepository.class);
        MatchRepository matchRepo = mock(MatchRepository.class);
        TransactionTemplate txTemplate = new TransactionTemplate() {
            @Override
            public <T> T execute(TransactionCallback<T> action) {
                return action.doInTransaction(mock(TransactionStatus.class));
            }
        };
        CacheManager cacheManager = mock(CacheManager.class);
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        Clock clock = Clock.fixed(Instant.parse("2026-12-13T18:00:00Z"), ZoneOffset.UTC);

        Competition competition = Competition.create("PL", "Premier League", "England");
        Team home = Team.create(1, "Arsenal", "Arsenal", "ARS", null, "Emirates", null);
        Team away = Team.create(2, "Chelsea", "Chelsea", "CHE", null, "Stamford Bridge", null);
        Match existingMatch = Match.create(
                100, competition, 2026, 1, home, away, null,
                LocalDateTime.of(2026, 12, 13, 15, 0),
                MatchStatus.SCHEDULED,
                LocalDateTime.of(2026, 12, 12, 12, 0)
        );

        when(competitionRepo.findByCode("PL")).thenReturn(Optional.of(competition));
        when(client.fetchTeams("PL", 2026)).thenReturn(new FootballDataTeamsResponse(List.of()));
        when(teamRepo.findByApiId(1)).thenReturn(Optional.of(home));
        when(teamRepo.findByApiId(2)).thenReturn(Optional.of(away));
        when(matchRepo.findLockedByApiId(100)).thenReturn(Optional.of(existingMatch));
        when(matchRepo.save(any(Match.class))).thenAnswer(inv -> inv.getArgument(0));
        when(client.fetchMatches("PL", 2026)).thenReturn(new FootballDataMatchesResponse(List.of(
                new ApiMatch(
                        100,
                        Instant.parse("2026-12-13T15:00:00Z"),
                        "FINISHED",
                        1,
                        Instant.parse("2026-12-13T17:00:00Z"),
                        new ApiTeamRef(1, "Arsenal"),
                        new ApiTeamRef(2, "Chelsea")
                )
        )));

        FootballDataSyncService service = new FootballDataSyncService(
                client, properties, competitionRepo, stadiumRepo, teamRepo, matchRepo,
                txTemplate, cacheManager, redisTemplate, clock, mock(org.springframework.context.ApplicationEventPublisher.class),
                new com.backend.match.service.match.MatchLifecycle(
                        mock(com.backend.order.repository.OrderRepository.class),
                        mock(com.backend.seat.repository.SeatRepository.class),
                        mock(com.backend.ticket.repository.TicketStore.class),
                        mock(com.backend.resale.repository.ResaleListingRepository.class), clock),
                mock(com.backend.common.JobLocks.class, org.mockito.Answers.RETURNS_MOCKS)
        );

        existingMatch.setSalesPaused(true);
        SyncReport report = service.syncAll();
        assertThat(existingMatch.isSalesPaused()).isTrue();

        assertThat(report.competitionsProcessed()).isEqualTo(1);
        assertThat(report.matchesUpserted()).isEqualTo(1);
        assertThat(existingMatch.getStatus()).isEqualTo(MatchStatus.FINISHED);
        when(client.fetchTeams("PL", 2026)).thenThrow(new org.springframework.web.client.RestClientException("provider"));
        assertThat(service.syncAll().failedCompetitions()).containsExactly("PL");
        assertThat(service.lastReport().competitionsProcessed()).isZero();
        var seasonal = new FootballDataProperties(null, null, 0, null, 0, 0, false, null, null);
        assertThat(seasonal.seasonAt(java.time.LocalDate.of(2027, 6, 30))).isEqualTo(2026);
        assertThat(seasonal.seasonAt(java.time.LocalDate.of(2027, 7, 1))).isEqualTo(2027);
        assertThat(properties.seasonAt(java.time.LocalDate.of(2027, 7, 1))).isEqualTo(2026);

        when(client.fetchMatches("PL", 2026)).thenReturn(new FootballDataMatchesResponse(List.of(
                new ApiMatch(100, null, "CANCELLED", null, Instant.parse("2026-12-12T09:00:00Z"), null, null))));
        assertThat(service.syncAll().matchesSkipped()).isOne();
        assertThat(existingMatch.getStatus()).isEqualTo(MatchStatus.FINISHED);

        for (String state : List.of("UNKNOWN", "CANCELLED", "TIMED")) {
            when(client.fetchMatches("PL", 2026)).thenReturn(new FootballDataMatchesResponse(List.of(
                    new ApiMatch(100, state.equals("CANCELLED") ? null : Instant.parse("2026-12-13T15:00:00Z"), state, 1,
                            Instant.parse(state.equals("CANCELLED") ? "2026-12-14T17:00:00Z" : "2026-12-15T17:00:00Z"),
                            new ApiTeamRef(1, "Arsenal"), new ApiTeamRef(2, "Chelsea")))));
            var update = service.syncAll();
            assertThat(update.matchesUpserted()).isEqualTo(state.equals("CANCELLED") ? 1 : 0);
            assertThat(existingMatch.getStatus()).isEqualTo(state.equals("UNKNOWN")
                    ? MatchStatus.FINISHED : MatchStatus.CANCELLED);
        }
    }
}
