package com.backend.order.service;

import com.backend.match.entity.Match;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.seat.repository.SeatRepository;
import com.backend.ticket.repository.TicketStore;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class TicketAllowance {
    private final TicketStore tickets;
    private final SeatRepository seats;
    private final ResaleListingRepository listings;

    // Caller holds the buyer row lock. Pending orders already own seat locks,
    // so converting a hold to an order or ticket consumes zero extra places.
    public void requireCapacity(Integer buyer, Match match, LocalDateTime now, long additional) {
        var id = match.getId();
        long allocated = tickets.countActiveTicketsByOwnerAndMatch(buyer, id)
                + seats.countActiveLocksByUserAndMatch(buyer, id, now)
                + listings.activeReservations(buyer, id, now);
        if (allocated + additional > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Exceeds maximum of " + match.getMaxTicketsPerUser() + " tickets per user for this match");
        }
    }
}
