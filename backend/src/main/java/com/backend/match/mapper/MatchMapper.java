package com.backend.match.mapper;

import com.backend.match.dto.match.MatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.seat.repository.SeatRepository.Inventory;
import java.time.LocalDateTime;
import org.springframework.stereotype.Component;

@Component
public class MatchMapper {

    public MatchResponse toResponse(Match match, Inventory inventory, LocalDateTime now) {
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
                match.isPublished(),
                match.getStadium() == null ? null : match.getStadium().getId(),
                match.getMaxTicketsPerUser(),
                match.isPublished() && match.getKickoffAt().isAfter(now)
                        && (match.getStatus() == MatchStatus.SCHEDULED || match.getStatus() == MatchStatus.TIMED),
                inventory == null ? null : inventory.getFromPrice(),
                inventory == null ? 0 : inventory.getAvailableSeats(),
                com.backend.common.CountryFlags.key(match.getCompetition().getCountry())
        );
    }
}
