package com.backend.order.mapper;

import com.backend.order.dto.order.OrderItemResponse;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.entity.Order;
import com.backend.order.entity.OrderItem;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class OrderMapper {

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

        return new OrderResponse(
                order.getId(),
                order.getUser().getId(),
                order.getMatch().getId(),
                order.getMatch().getHomeTeam().getName(),
                order.getMatch().getAwayTeam().getName(),
                order.getMatch().getKickoffAt(),
                order.getStatus(),
                order.getTotalAmount(),
                order.getPaymentStatus(),
                order.getPaymentReference(),
                order.getOrderedAt(),
                order.getPaidAt(),
                order.getCancelledAt(),
                order.getRefundedAt(),
                itemResponses
        );
    }
}
