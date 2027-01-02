package com.backend.match.sync;

import com.backend.common.response.ApiResponse;
import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.entity.Match;
import com.backend.match.entity.Team;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.sync.client.FootballDataClient;
import com.backend.match.sync.controller.SyncController;
import com.backend.match.sync.dto.FootballDataMatchesResponse;
import com.backend.match.sync.dto.FootballDataMatchesResponse.ApiMatch;
import com.backend.match.sync.dto.FootballDataMatchesResponse.ApiTeamRef;
import com.backend.match.sync.dto.FootballDataTeamsResponse;
import com.backend.match.sync.dto.FootballDataTeamsResponse.ApiArea;
import com.backend.match.sync.dto.FootballDataTeamsResponse.ApiTeam;
import com.backend.match.sync.dto.SyncReport;
import com.backend.match.sync.properties.FootballDataProperties;
import com.backend.match.sync.service.FootballDataSyncService;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import org.junit.jupiter.api.Test;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SyncControllerAndServiceTest {

    @Test
    void syncAllSkipsWhenTokenIsMissing() {
        FootballDataClient client = mock(FootballDataClient.class);
        FootballDataProperties properties = new FootballDataProperties(
                null, "   ", 2026, List.of("PL"), 1L, 7, false, null, null);
        Clock clock = Clock.fixed(Instant.parse("2026-12-13T18:00:00Z"), ZoneOffset.UTC);

        FootballDataSyncService service = new FootballDataSyncService(
                client, properties,
                mock(CompetitionRepository.class),
                mock(StadiumRepository.class),
                mock(TeamRepository.class),
                mock(MatchRepository.class),
                mock(TransactionTemplate.class),
                mock(CacheManager.class),
                mock(StringRedisTemplate.class),
                clock, mock(org.springframework.context.ApplicationEventPublisher.class),
                mock(com.backend.match.service.match.MatchLifecycle.class),
                mock(com.backend.common.JobLocks.class, org.mockito.Answers.RETURNS_MOCKS)
        );

        SyncReport report = service.syncAll();

        assertThat(report.skippedDueToMissingToken()).isTrue();
        assertThat(service.lastReport()).isEqualTo(report);
        assertThat(report.competitionsProcessed()).isZero();
        verify(client, never()).fetchTeams(any(), any(Integer.class));
    }

    @Test
    void syncAllCreatesStadiumAndTeamsAndSkipsUnchangedMatch() {
        FootballDataClient client = mock(FootballDataClient.class);
        FootballDataProperties properties = new FootballDataProperties(
                null, "token-123", 2026, List.of("PL"), 1L, 7, false, null, null);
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
        Clock clock = Clock.fixed(Instant.parse("2026-12-13T18:00:00Z"), ZoneOffset.UTC);

        Competition pl = Competition.create("PL", "Premier League", "England");
        Stadium stadium = Stadium.create("Emirates Stadium", null, "England");
        Team home = Team.create(10, "Arsenal", "Arsenal", "ARS", null, "Emirates Stadium", stadium);
        Team away = Team.create(20, "Liverpool", "Liverpool", "LIV", null, "Anfield", null);
        Instant unchangedAt = Instant.parse("2026-12-12T10:00:00Z");
        Match existing = Match.create(
                500, pl, 2026, 2, home, away, stadium,
                LocalDateTime.of(2026, 12, 20, 16, 0),
                MatchStatus.SCHEDULED,
                LocalDateTime.ofInstant(unchangedAt, ZoneOffset.UTC)
        );

        when(competitionRepo.findByCode("PL")).thenReturn(Optional.of(pl));
        when(stadiumRepo.findByCountryAndName("England", "Emirates Stadium")).thenReturn(Optional.empty());
        when(stadiumRepo.save(any(Stadium.class))).thenReturn(stadium);
        when(teamRepo.findByApiId(10)).thenReturn(Optional.empty(), Optional.of(home));
        when(teamRepo.findByApiId(20)).thenReturn(Optional.of(away));
        when(teamRepo.save(any(Team.class))).thenAnswer(inv -> inv.getArgument(0));
        when(matchRepo.findLockedByApiId(500)).thenReturn(Optional.of(existing));

        when(client.fetchTeams("PL", 2026)).thenReturn(new FootballDataTeamsResponse(List.of(
                new ApiTeam(10, "Arsenal", "Arsenal", "ARS", null, "Emirates Stadium", new ApiArea(1, "England"))
        )));
        when(client.fetchMatches("PL", 2026)).thenReturn(new FootballDataMatchesResponse(List.of(
                new ApiMatch(500, Instant.parse("2026-12-20T16:00:00Z"), "SCHEDULED", 2,
                        unchangedAt, new ApiTeamRef(10, "Arsenal"), new ApiTeamRef(20, "Liverpool"))
        )));

        FootballDataSyncService service = new FootballDataSyncService(
                client, properties, competitionRepo, stadiumRepo, teamRepo, matchRepo,
                txTemplate, mock(CacheManager.class), mock(StringRedisTemplate.class), clock, mock(org.springframework.context.ApplicationEventPublisher.class),
                mock(com.backend.match.service.match.MatchLifecycle.class),
                mock(com.backend.common.JobLocks.class, org.mockito.Answers.RETURNS_MOCKS)
        );

        SyncReport report = service.syncAll();

        assertThat(report.teamsUpserted()).isEqualTo(1);
        assertThat(report.matchesUpserted()).isZero();
        assertThat(report.matchesSkipped()).isEqualTo(1);
        verify(matchRepo, never()).save(any(Match.class));
    }

    @Test
    void syncControllerReturns202WhenIdleAnd409WhenRunning() {
        FootballDataSyncService syncService = mock(FootballDataSyncService.class);
        SyncController controller = new SyncController(syncService);

        when(syncService.isSyncRunning()).thenReturn(false);
        ResponseEntity<ApiResponse<Map<String, String>>> accepted = controller.syncFootballData();
        assertThat(accepted.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
        assertThat(accepted.getBody()).isNotNull();
        assertThat(accepted.getBody().message()).isEqualTo("Football-data sync started");
        assertThat(accepted.getBody().data()).containsEntry("status", "ACCEPTED");
        verify(syncService).triggerSyncAsync();

        when(syncService.isSyncRunning()).thenReturn(true);
        assertThatThrownBy(controller::syncFootballData)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT));
    }
}
