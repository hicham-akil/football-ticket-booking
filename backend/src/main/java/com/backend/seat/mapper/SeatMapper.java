package com.backend.seat.mapper;

import com.backend.seat.dto.seat.SeatResponse;
import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
public class SeatMapper {

    public SeatResponse toResponse(Seat seat, LocalDateTime now) {
        SeatStatus effectiveStatus = seat.isEffectivelyAvailable(now) ? SeatStatus.AVAILABLE : seat.getStatus();
        LocalDateTime expiresAt = effectiveStatus == SeatStatus.LOCKED ? seat.getLockExpiresAt() : null;
        return new SeatResponse(
                seat.getId(),
                seat.getMatch().getId(),
                seat.getZone().getId(),
                seat.getZone().getName(),
                seat.getSeatRow(),
                seat.getSeatNumber(),
                effectiveStatus == SeatStatus.AVAILABLE ? seat.getPrice() : seat.acceptedPrice(),
                effectiveStatus,
                expiresAt
        );
    }
}
