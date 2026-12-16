package com.backend.match.mapper;

import com.backend.match.dto.match.MatchResponse;
import com.backend.match.entity.Match;
import org.springframework.stereotype.Component;

@Component
public class MatchMapper {

    public MatchResponse toResponse(Match match) {
        return new MatchResponse(
                match.getId(),
                match.getCompetition().getCode(),
                match.getCompetition().getName(),
                match.getSeason(),
                match.getMatchday(),
                match.getHomeTeam().getName(),
                match.getHomeTeam().getShortName(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getName(),
                match.getAwayTeam().getShortName(),
                match.getAwayTeam().getCrestUrl(),
                match.getStadium() != null ? match.getStadium().getName() : null,
                match.getStadium() != null ? match.getStadium().getCity() : null,
                match.getStadium() != null ? match.getStadium().getCountry() : null,
                match.getKickoffAt(),
                match.getStatus(),
                match.isPublished()
        );
    }
}
