package com.backend.ticket.mapper;

import com.backend.ticket.dto.TicketResponse;
import com.backend.ticket.entity.Ticket;
import org.springframework.stereotype.Component;

@Component
public class TicketMapper {

    public TicketResponse toResponse(Ticket ticket) {
        var seat = ticket.getSeat();
        var match = seat.getMatch();
        return new TicketResponse(
                ticket.getId(),
                ticket.getOrder().getId(),
                match.getId(),
                match.getHomeTeam().getName(),
                match.getAwayTeam().getName(),
                match.getStadium() != null ? match.getStadium().getName() : null,
                match.getKickoffAt(),
                seat.getId(),
                seat.getZone().getName(),
                seat.getSeatRow(),
                seat.getSeatNumber(),
                ticket.getOriginalPrice(),
                ticket.getStatus(),
                ticket.getQrToken(),
                ticket.getCreatedAt(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getCrestUrl(),
                match.getCompetition().getName(),
                match.getCompetition().getCode(),
                match.getStadium() == null ? null : match.getStadium().getCity()
        );
    }
}
