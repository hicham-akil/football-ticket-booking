package com.backend.resale.mapper;

import com.backend.resale.dto.PublicListing;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.entity.ResaleListing;
import org.springframework.stereotype.Component;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.order.enums.PaymentStatus;
import java.time.Clock;
import java.time.LocalDateTime;

@Component
@lombok.RequiredArgsConstructor
public class ResaleMapper {
    private final Clock clock;

    public PublicListing toPublic(ResaleListing listing) {
        boolean released = listing.expiredAt(LocalDateTime.now(clock));
        var seat = listing.getTicket().getSeat();
        var match = seat.getMatch();
        return new PublicListing(
                listing.getId(), match.getId(), match.getHomeTeam().getName(),
                match.getAwayTeam().getName(), match.getKickoffAt(), seat.getZone().getName(),
                seat.getSeatRow(), seat.getSeatNumber(), listing.getPrice(),
                released ? ResaleListingStatus.ACTIVE : listing.getStatus(), listing.getCreatedAt(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getCrestUrl(),
                match.getCompetition().getName(),
                match.getCompetition().getCode(),
                match.getStadium() == null ? null : match.getStadium().getCity(),
                match.getStadium() == null ? null : match.getStadium().getName(),
                listing.getTicket().getOriginalPrice()
        );
    }

    public ResaleListingResponse toResponse(ResaleListing listing) {
        boolean released = listing.expiredAt(LocalDateTime.now(clock));
        var ticket = listing.getTicket();
        var seat = ticket.getSeat();
        var match = seat.getMatch();
        return new ResaleListingResponse(
                listing.getId(),
                ticket.getId(),
                match.getId(),
                match.getHomeTeam().getName(),
                match.getAwayTeam().getName(),
                match.getKickoffAt(),
                seat.getZone().getName(),
                seat.getSeatRow(),
                seat.getSeatNumber(),
                listing.getSeller().getId(),
                !released && listing.getBuyer() != null ? listing.getBuyer().getId() : null,
                listing.getPrice(),
                released ? ResaleListingStatus.ACTIVE : listing.getStatus(),
                released ? null : listing.getReservedUntil(),
                released ? PaymentStatus.NOT_ATTEMPTED : listing.getPaymentStatus(),
                listing.getPaidAt(),
                listing.getTransferredAt(),
                listing.getCreatedAt(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getCrestUrl(),
                match.getCompetition().getName(),
                match.getCompetition().getCode(),
                match.getStadium() == null ? null : match.getStadium().getCity(),
                match.getStadium() == null ? null : match.getStadium().getName(),
                listing.getTicket().getOriginalPrice()
        );
    }
}
