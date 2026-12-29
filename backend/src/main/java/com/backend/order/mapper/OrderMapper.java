package com.backend.order.mapper;

import com.backend.order.dto.order.OrderItemResponse;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.entity.Order;
import com.backend.order.entity.OrderItem;
import org.springframework.stereotype.Component;

import com.backend.order.enums.OrderStatus;
import java.time.LocalDateTime;
import java.util.List;

@Component
@lombok.RequiredArgsConstructor
public class OrderMapper {
    private final java.time.Clock clock;

    private LocalDateTime deadline(Order order, List<OrderItem> items) {
        if (order.getStatus() != OrderStatus.PENDING || items.isEmpty()) {
            return null;
        }
        var deadline = order.getOrderedAt() == null ? null : order.getOrderedAt().plus(Order.PENDING_TTL);
        for (OrderItem item : items) {
            var seat = item.getSeat();
            var expiry = seat.getLockExpiresAt();
            if (!order.getId().equals(seat.getPendingOrderId()) || expiry == null || seat.getLockedBy() == null
                    || !seat.getLockedBy().getId().equals(order.getUser().getId())) {
                return null;
            }
            if (deadline == null || expiry.isBefore(deadline)) {
                deadline = expiry;
            }
        }
        var kickoff = order.getMatch().getKickoffAt();
        return deadline != null && kickoff.isBefore(deadline) ? kickoff : deadline;
    }

    public OrderResponse toResponse(Order order, List<OrderItem> items) {
        List<OrderItemResponse> itemResponses = items.stream()
                .map(item -> new OrderItemResponse(
                        item.getId(),
                        item.getSeat().getId(),
                        item.getSeat().getZone().getId(),
                        item.getSeat().getZone().getName(),
                        item.getSeat().getSeatRow(),
                        item.getSeat().getSeatNumber(),
                        item.getPrice()
                ))
                .toList();

        var match = order.getMatch();
        var expires = deadline(order, items);
        var status = order.getStatus();
        var now = LocalDateTime.now(clock);
        if (status == OrderStatus.PENDING && order.getOrderedAt() != null
                && (!match.getKickoffAt().isAfter(now) || !order.getOrderedAt().plus(Order.PENDING_TTL).isAfter(now)
                || (expires != null && !expires.isAfter(now)))) {
            status = OrderStatus.EXPIRED;
        }
        return new OrderResponse(
                order.getId(),
                order.getUser().getId(),
                order.getMatch().getId(),
                order.getMatch().getHomeTeam().getName(),
                order.getMatch().getAwayTeam().getName(),
                order.getMatch().getKickoffAt(),
                status,
                order.getTotalAmount(),
                order.getPaymentStatus(),
                order.getPaymentReference(),
                order.getOrderedAt(),
                order.getPaidAt(),
                order.getCancelledAt(),
                order.getRefundedAt(),
                itemResponses,
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getCrestUrl(),
                match.getCompetition().getName(),
                match.getCompetition().getCode(),
                match.getStadium() == null ? null : match.getStadium().getCity(),
                match.getStadium() == null ? null : match.getStadium().getName(),
                expires,
                order.getRefundAmount()
        );
    }
}
