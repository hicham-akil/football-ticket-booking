package com.backend.match.sync.service;

import com.backend.competition.entity.Competition;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.match.entity.Team;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import com.backend.match.sync.client.FootballDataClient;
import com.backend.match.sync.dto.FootballDataMatchesResponse;
import com.backend.match.sync.dto.FootballDataMatchesResponse.ApiMatch;
import com.backend.match.sync.dto.FootballDataTeamsResponse;
import com.backend.match.sync.dto.FootballDataTeamsResponse.ApiTeam;
import com.backend.match.sync.dto.SyncReport;
import com.backend.match.sync.properties.FootballDataProperties;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClientException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

@Slf4j
@Service
@RequiredArgsConstructor
public class FootballDataSyncService {

    private static final String LAST_SYNC_REDIS_KEY = "football-data:last-sync";

    private final FootballDataClient client;
    private final FootballDataProperties properties;
    private final CompetitionRepository competitionRepository;
    private final StadiumRepository stadiumRepository;
    private final TeamRepository teamRepository;
    private final MatchRepository matchRepository;
    private final TransactionTemplate transactionTemplate;
    private final CacheManager cacheManager;
    private final StringRedisTemplate redisTemplate;
    private final Clock clock;
    private final org.springframework.context.ApplicationEventPublisher events;

    private final AtomicBoolean syncRunning = new AtomicBoolean(false);

    @Async
    @EventListener(ApplicationReadyEvent.class)
    public void syncOnStartupIfEmpty() {
        if (!properties.syncOnStartupIfEmpty()) {
            return;
        }
        if (teamRepository.count() > 0 && matchRepository.count() > 0) {
            log.info("Football-data tables already populated; skipping startup sync");
            return;
        }
        log.info("Football-data tables empty on startup; triggering initial async sync");
        syncAll();
    }

    @Async
    public void triggerSyncAsync() {
        syncAll();
    }

    public boolean isSyncRunning() {
        return syncRunning.get();
    }

    @Scheduled(
            fixedDelayString = "#{${app.football-data.sync-interval-days:7} * 24 * 60 * 60 * 1000L}",
            initialDelayString = "#{${app.football-data.sync-interval-days:7} * 24 * 60 * 60 * 1000L}"
    )
    public void scheduledSync() {
        syncAll();
    }

    public SyncReport syncAll() {
        Instant now = clock.instant();
        if (properties.token() == null || properties.token().isBlank()) {
            log.warn("FOOTBALL_DATA_TOKEN is not configured; skipping football-data.org sync");
            return new SyncReport(now, 0, 0, 0, 0, true);
        }

        if (!syncRunning.compareAndSet(false, true)) {
            log.warn("Football-data sync is already running; skipping duplicate trigger");
            return new SyncReport(now, 0, 0, 0, 0, false);
        }

        int competitionsProcessed = 0;
        int teamsUpserted = 0;
        int matchesUpserted = 0;
        int matchesSkipped = 0;

        try {
            List<String> codes = properties.competitions();
            for (int i = 0; i < codes.size(); i++) {
                String code = codes.get(i).trim().toUpperCase();
                Competition competition = competitionRepository.findByCode(code).orElse(null);
                if (competition == null) {
                    log.warn("Competition code={} not found in DB; skipping", code);
                    continue;
                }

                try {
                    FootballDataTeamsResponse teamsResp = client.fetchTeams(code, properties.season());
                    if (teamsResp != null && teamsResp.teams() != null) {
                        Integer count = transactionTemplate.execute(
                                status -> upsertTeams(teamsResp.teams()));
                        teamsUpserted += count != null ? count : 0;
                    }

                    pauseForRateLimit();

                    FootballDataMatchesResponse matchesResp = client.fetchMatches(code, properties.season());
                    if (matchesResp != null && matchesResp.matches() != null) {
                        int[] counts = transactionTemplate.execute(
                                status -> upsertMatches(competition, matchesResp.matches()));
                        if (counts != null) {
                            matchesUpserted += counts[0];
                            matchesSkipped += counts[1];
                        }
                    }

                    competitionsProcessed++;
                    if (i < codes.size() - 1) {
                        pauseForRateLimit();
                    }
                } catch (RestClientException ex) {
                    log.error("Failed to sync competition {}: {}", code, ex.getMessage());
                }
            }

            evictCaches();
            recordLastSyncTimestamp(clock.instant());
            log.info("Football-data sync finished: competitions={}, teamsUpserted={}, matchesUpserted={}, matchesSkipped={}",
                    competitionsProcessed, teamsUpserted, matchesUpserted, matchesSkipped);
        } finally {
            syncRunning.set(false);
        }

        SyncReport report = new SyncReport(clock.instant(), competitionsProcessed, teamsUpserted,
                matchesUpserted, matchesSkipped, false);
        if (teamsUpserted > 0 || matchesUpserted > 0) events.publishEvent(report);
        return report;
    }

    private int upsertTeams(List<ApiTeam> apiTeams) {
        int count = 0;
        for (ApiTeam apiTeam : apiTeams) {
            if (apiTeam.id() == null || apiTeam.name() == null || apiTeam.name().isBlank()) {
                continue;
            }

            Stadium stadium = resolveStadium(apiTeam);
            Team team = teamRepository.findByApiId(apiTeam.id()).orElse(null);

            String name = truncate(apiTeam.name().trim(), 80);
            String shortName = truncate(trimOrNull(apiTeam.shortName()), 50);
            String tla = truncate(trimOrNull(apiTeam.tla()), 5);
            String crestUrl = truncate(trimOrNull(apiTeam.crest()), 255);
            String venueName = truncate(trimOrNull(apiTeam.venue()), 120);

            if (team == null) {
                team = Team.create(apiTeam.id(), name, shortName, tla, crestUrl, venueName, stadium);
            } else {
                team.setName(name);
                team.setShortName(shortName);
                team.setTla(tla);
                team.setCrestUrl(crestUrl);
                team.setVenueName(venueName);
                if (team.getStadium() == null && stadium != null) {
                    team.setStadium(stadium);
                }
            }

            teamRepository.save(team);
            count++;
        }
        return count;
    }

    private Stadium resolveStadium(ApiTeam apiTeam) {
        String venue = trimOrNull(apiTeam.venue());
        String country = apiTeam.area() != null ? trimOrNull(apiTeam.area().name()) : null;
        if (venue == null || country == null) {
            return null;
        }

        String normalizedVenue = truncate(venue, 100);
        String normalizedCountry = truncate(country, 60);

        return stadiumRepository.findByCountryAndName(normalizedCountry, normalizedVenue)
                .orElseGet(() -> stadiumRepository.save(
                        Stadium.create(normalizedVenue, null, normalizedCountry)));
    }

    private int[] upsertMatches(Competition competition, List<ApiMatch> apiMatches) {
        int upserted = 0;
        int skipped = 0;

        for (ApiMatch apiMatch : apiMatches) {
            if (apiMatch.id() == null || apiMatch.utcDate() == null
                    || apiMatch.homeTeam() == null || apiMatch.awayTeam() == null
                    || apiMatch.homeTeam().id() == null || apiMatch.awayTeam().id() == null
                    || apiMatch.homeTeam().id().equals(apiMatch.awayTeam().id())) {
                skipped++;
                continue;
            }

            Team homeTeam = teamRepository.findByApiId(apiMatch.homeTeam().id()).orElse(null);
            Team awayTeam = teamRepository.findByApiId(apiMatch.awayTeam().id()).orElse(null);
            if (homeTeam == null || awayTeam == null) {
                skipped++;
                continue;
            }

            LocalDateTime kickoffAt = toUtcLocalDateTime(apiMatch.utcDate());
            LocalDateTime apiLastUpdated = toUtcLocalDateTime(apiMatch.lastUpdated());
            MatchStatus status = parseStatus(apiMatch.status());

            Match existing = matchRepository.findByApiId(apiMatch.id()).orElse(null);
            if (existing != null) {
                if (apiLastUpdated != null && apiLastUpdated.equals(existing.getApiLastUpdated())) {
                    skipped++;
                    continue;
                }
                existing.setCompetition(competition);
                existing.setSeason(properties.season());
                existing.setMatchday(apiMatch.matchday());
                existing.setHomeTeam(homeTeam);
                existing.setAwayTeam(awayTeam);
                if (existing.getStadium() == null && homeTeam.getStadium() != null) {
                    existing.setStadium(homeTeam.getStadium());
                }
                existing.setKickoffAt(kickoffAt);
                existing.setStatus(status);
                existing.setApiLastUpdated(apiLastUpdated);
                matchRepository.save(existing);
            } else {
                Match created = Match.create(
                        apiMatch.id(),
                        competition,
                        properties.season(),
                        apiMatch.matchday(),
                        homeTeam,
                        awayTeam,
                        homeTeam.getStadium(),
                        kickoffAt,
                        status,
                        apiLastUpdated
                );
                matchRepository.save(created);
            }
            upserted++;
        }

        return new int[]{upserted, skipped};
    }

    private void evictCaches() {
        clearCache("competitions");
        clearCache("matches");
    }

    private void clearCache(String cacheName) {
        Cache cache = cacheManager.getCache(cacheName);
        if (cache != null) {
            cache.clear();
        }
    }

    private void recordLastSyncTimestamp(Instant timestamp) {
        try {
            redisTemplate.opsForValue().set(
                    LAST_SYNC_REDIS_KEY,
                    timestamp.toString(),
                    Duration.ofDays(properties.syncIntervalDays())
            );
        } catch (Exception ex) {
            log.warn("Could not record last sync timestamp in Redis: {}", ex.getMessage());
        }
    }

    private void pauseForRateLimit() {
        try {
            Thread.sleep(properties.requestDelayMs());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        }
    }

    private LocalDateTime toUtcLocalDateTime(Instant instant) {
        return instant != null ? LocalDateTime.ofInstant(instant, ZoneOffset.UTC) : null;
    }

    private MatchStatus parseStatus(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank()) {
            return MatchStatus.SCHEDULED;
        }
        try {
            return MatchStatus.valueOf(rawStatus.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            return MatchStatus.SCHEDULED;
        }
    }

    private String trimOrNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }
}
