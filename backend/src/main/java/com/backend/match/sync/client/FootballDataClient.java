package com.backend.match.sync.client;

import com.backend.match.sync.properties.FootballDataProperties;
import com.backend.match.sync.dto.FootballDataMatchesResponse;
import com.backend.match.sync.dto.FootballDataTeamsResponse;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;

@Component
public class FootballDataClient {

    private final RestClient restClient;

    public FootballDataClient(FootballDataProperties properties) {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(properties.connectTimeout())
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.readTimeout());

        this.restClient = RestClient.builder()
                .baseUrl(properties.baseUrl())
                .requestFactory(requestFactory)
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
                .uri("/competitions/{code}/matches?season={season}", competitionCode, season)
                .retrieve()
                .body(FootballDataMatchesResponse.class);
    }
}
