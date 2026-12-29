package com.backend.match.service.match;

import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.order.entity.Order;
import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;
import com.backend.order.repository.OrderRepository;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.resale.repository.ResaleListingRepository;
import com.backend.seat.repository.SeatRepository;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.repository.TicketStore;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MatchLifecycle {
    private final OrderRepository orders;
    private final SeatRepository seats;
    private final TicketStore tickets;
    private final ResaleListingRepository listings;
    private final Clock clock;

    // Both staff and provider updates hold an exclusive lock on this match.
    @Transactional(propagation = Propagation.MANDATORY)
    public void transition(Match match, MatchStatus next) {
        if (match.getStatus() == MatchStatus.CANCELLED && next != MatchStatus.CANCELLED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A cancelled match cannot be reopened");
        if (next == MatchStatus.CANCELLED) cancel(match.getId());
        match.setStatus(next);
    }

    private void cancel(Integer id) {
        var open = orders.lockOpenByMatch(id);
        var inventory = seats.lockAllocated(id);
        var byOrder = tickets.lockForCancellation(id).stream()
                .collect(Collectors.groupingBy(ticket -> ticket.getOrder().getId()));
        var transferred = new HashSet<Integer>();
        for (var listing : listings.lockForCancellation(id)) {
            if (listing.getStatus() == ResaleListingStatus.SOLD) {
                transferred.add(listing.getTicket().getId());
                continue;
            }
            listing.setStatus(ResaleListingStatus.WITHDRAWN);
            listing.setReservedUntil(null);
            listing.setBuyer(null);
            listing.setPaymentReference(null);
            listing.setPaymentStatus(PaymentStatus.NOT_ATTEMPTED);
        }

        var now = LocalDateTime.now(clock);
        // Used tickets also belong to orders resolved by an earlier cancellation.
        var admitted = byOrder.values().stream().flatMap(List::stream)
                .filter(ticket -> ticket.getStatus() == TicketStatus.USED)
                .map(ticket -> ticket.getSeat().getId()).collect(Collectors.toSet());
        for (var order : open) {
            if (order.getStatus() == OrderStatus.PENDING) {
                if (!order.getOrderedAt().plus(Order.PENDING_TTL).isAfter(now)) {
                    order.setStatus(OrderStatus.EXPIRED);
                    continue;
                }
            } else {
                var issued = byOrder.getOrDefault(order.getId(), List.of());
                if (issued.isEmpty()) throw new IllegalStateException("Paid order has no tickets");
                BigDecimal primaryRefund = BigDecimal.ZERO;
                int direct = 0;
                for (Ticket ticket : issued) {
                    if (ticket.getStatus() == TicketStatus.USED) {
                        continue;
                    }
                    ticket.cancelAndRefund(now);
                    // A transferred ticket refunds its current holder, never the original seller.
                    if (!transferred.contains(ticket.getId())) {
                        primaryRefund = primaryRefund.add(ticket.getRefundAmount());
                        direct++;
                    }
                }
                if (direct > 0) order.setRefundAmount(primaryRefund);
                if (direct == issued.size()) {
                    order.setPaymentStatus(PaymentStatus.REFUNDED);
                    order.setRefundedAt(now);
                }
            }
            order.setStatus(OrderStatus.CANCELLED);
            order.setCancelledAt(now);
        }

        for (var seat : inventory) {
            if (!admitted.contains(seat.getId())) seat.release();
        }
    }
}
