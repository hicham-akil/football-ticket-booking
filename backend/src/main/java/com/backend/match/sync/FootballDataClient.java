package com.backend.match.sync;

import com.backend.match.sync.dto.FootballDataMatchesResponse;
import com.backend.match.sync.dto.FootballDataTeamsResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class FootballDataClient {

    private static final String SYNC_STATUSES = "SCHEDULED,TIMED,POSTPONED,SUSPENDED,CANCELLED";

    private final RestClient restClient;

    public FootballDataClient(FootballDataProperties properties) {
        this.restClient = RestClient.builder()
                .baseUrl(properties.baseUrl())
                .defaultHeader("X-Auth-Token", properties.token() != null ? properties.token() : "")
                .build();
    }

    public FootballDataTeamsResponse fetchTeams(String competitionCode, int season) {
        return restClient.get()
                .uri("/competitions/{code}/teams?season={season}", competitionCode, season)
                .retrieve()
                .body(FootballDataTeamsResponse.class);
    }

    public FootballDataMatchesResponse fetchMatches(String competitionCode, int season) {
        return restClient.get()
                .uri("/competitions/{code}/matches?season={season}&status={status}",
                        competitionCode, season, SYNC_STATUSES)
                .retrieve()
                .body(FootballDataMatchesResponse.class);
    }
}
