package com.backend.ticket.mapper;

import com.backend.ticket.dto.TicketResponse;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import com.backend.match.enums.MatchStatus;
import org.springframework.stereotype.Component;

@Component
public class TicketMapper {

    public TicketResponse toResponse(Ticket ticket, Integer viewerId) {
        var seat = ticket.getSeat();
        var match = seat.getMatch();
        boolean showQr = ticket.getOwner().getId().equals(viewerId)
                && ticket.getStatus() == TicketStatus.VALID && match.getStatus() != MatchStatus.CANCELLED;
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
                ticket.getPricePaid(),
                ticket.getStatus(),
                showQr ? ticket.getQrToken() : null,
                ticket.getCreatedAt(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getCrestUrl(),
                match.getCompetition().getName(),
                match.getCompetition().getCode(),
                match.getStadium() == null ? null : match.getStadium().getCity(),
                ticket.getRefundAmount(), ticket.getRefundedAt(),
                match.isPublished() && !match.isSalesPaused() && match.getStatus().allowsBooking()
        );
    }
}
