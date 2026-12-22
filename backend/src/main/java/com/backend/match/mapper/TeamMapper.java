package com.backend.match.mapper;

import com.backend.match.dto.team.TeamResponse;
import com.backend.match.entity.Team;
import org.springframework.stereotype.Component;

@Component
public class TeamMapper {

    public TeamResponse toResponse(Team team) {
        return new TeamResponse(
                team.getId(),
                team.getApiId(),
                team.getName(),
                team.getShortName(),
                team.getTla(),
                team.getCrestUrl(),
                team.getVenueName(),
                team.getStadium() != null ? team.getStadium().getId() : null,
                team.getStadium() != null ? team.getStadium().getName() : null,
                com.backend.common.CountryFlags.key(team.getStadium() == null ? null : team.getStadium().getCountry())
        );
    }
}
