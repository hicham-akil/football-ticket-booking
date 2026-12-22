package com.backend.order.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.order.dto.order.CreateOrderRequest;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.entity.Order;
import com.backend.order.entity.OrderItem;
import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;
import com.backend.order.mapper.OrderMapper;
import com.backend.order.repository.OrderItemRepository;
import com.backend.order.repository.OrderRepository;
import com.backend.seat.entity.Seat;
import com.backend.seat.repository.SeatRepository;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.repository.TicketStore;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import com.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrderService {


    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final MatchRepository matchRepository;
    private final SeatRepository seatRepository;
    private final UserRepository userRepository;
    private final TicketStore ticketStore;
    private final OrderMapper orderMapper;
    private final Clock clock;

    @Transactional
    public OrderResponse createOrder(Integer userId, CreateOrderRequest request) {
        Match match = matchRepository.findById(request.matchId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isPublished()
                || (match.getStatus() != MatchStatus.SCHEDULED && match.getStatus() != MatchStatus.TIMED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is not open for booking");
        }
        LocalDateTime now = LocalDateTime.now(clock);
        if (!match.getKickoffAt().isAfter(now)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match kickoff has already passed");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, match.getId());
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        long activeTickets = ticketStore.countActiveTicketsByOwnerAndMatch(userId, match.getId());
        if (activeTickets + seats.size() > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Exceeds maximum of " + match.getMaxTicketsPerUser() + " tickets per user for this match");
        }

        BigDecimal total = BigDecimal.ZERO;
        for (Seat seat : seats) {
            if (!seat.isLockedBy(userId, now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat " + seat.getId() + " must be actively locked by you before creating an order");
            }
            total = total.add(seat.getPrice());
        }

        Order order = orderRepository.saveAndFlush(Order.create(user, match, total));
        List<OrderItem> items = seats.stream()
                .map(seat -> OrderItem.create(order, seat, seat.getPrice()))
                .toList();
        orderItemRepository.saveAll(items);

        // Refresh lock window to match pending order TTL
        LocalDateTime lockExpiry = now.plus(Order.PENDING_TTL);
        seats.forEach(seat -> seat.lock(user, lockExpiry));
        seatRepository.saveAll(seats);

        Order loaded = orderRepository.findWithDetailsById(order.getId()).orElse(order);
        List<OrderItem> loadedItems = orderItemRepository.findByOrderId(order.getId());
        log.info("Order created: id={}, userId={}, matchId={}, total={}", order.getId(), userId, match.getId(), total);
        return orderMapper.toResponse(loaded, loadedItems);
    }

    public PagedResponse<OrderResponse> getMyOrders(Integer userId,
                                                  OrderStatus status,
                                                  PaymentStatus paymentStatus,
                                                  Pageable pageable) {
        var orders = orderRepository.findByUserIdAndFilters(userId, status, paymentStatus, pageable);
        var ids = orders.stream().map(Order::getId).toList();
        var items = ids.isEmpty() ? List.<OrderItem>of() : orderItemRepository.findByOrderIdIn(ids);
        var grouped = items.stream().collect(java.util.stream.Collectors.groupingBy(item -> item.getOrder().getId()));
        return PagedResponse.from(orders.map(order ->
                orderMapper.toResponse(order, grouped.getOrDefault(order.getId(), List.of()))));
    }

    public OrderResponse getById(Integer orderId, AuthenticatedUser currentUser) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        ensureOwnerOrAdmin(order, currentUser);
        return orderMapper.toResponse(order, orderItemRepository.findByOrderId(orderId));
    }

    @Transactional
    public OrderResponse pay(Integer orderId, AuthenticatedUser currentUser, PaymentRequest request) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        ensureOwnerOrAdmin(order, currentUser);

        String reference = request.paymentReference().trim();
        if (order.getStatus() == OrderStatus.PAID) {
            if (reference.equals(order.getPaymentReference())) {
                return orderMapper.toResponse(
                        orderRepository.findWithDetailsById(orderId).orElse(order),
                        orderItemRepository.findByOrderId(orderId));
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is already paid with a different reference");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is not pending payment");
        }

        orderRepository.findByPaymentReference(reference)
                .filter(existing -> !existing.getId().equals(orderId))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Payment reference already used");
                });

        LocalDateTime now = LocalDateTime.now(clock);
        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        List<Integer> seatIds = items.stream().map(i -> i.getSeat().getId()).toList();
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(seatIds, order.getMatch().getId());

        if (!request.accepted()) {
            order.setPaymentStatus(PaymentStatus.DECLINED);
            order.setPaymentReference(reference);
            orderRepository.saveAndFlush(order);
            return orderMapper.toResponse(
                    orderRepository.findWithDetailsById(orderId).orElse(order), items);
        }

        for (Seat seat : seats) {
            if (!seat.isLockedBy(order.getUser().getId(), now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat lock expired for seat " + seat.getId());
            }
        }

        order.setStatus(OrderStatus.PAID);
        order.setPaymentStatus(PaymentStatus.ACCEPTED);
        order.setPaymentReference(reference);
        order.setPaidAt(now);
        orderRepository.saveAndFlush(order);

        for (Seat seat : seats) {
            seat.markSold();
        }
        seatRepository.saveAll(seats);

        List<Ticket> tickets = items.stream()
                .map(item -> Ticket.create(
                        order,
                        item.getSeat(),
                        order.getUser(),
                        item.getPrice(),
                        UUID.randomUUID().toString()))
                .toList();
        ticketStore.saveAll(tickets);

        log.info("Order paid: id={}, ticketsIssued={}", orderId, tickets.size());
        return orderMapper.toResponse(
                orderRepository.findWithDetailsById(orderId).orElse(order), items);
    }

    @Transactional
    public OrderResponse cancel(Integer orderId, AuthenticatedUser currentUser) {
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        ensureOwnerOrAdmin(order, currentUser);

        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is already cancelled");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        List<Integer> seatIds = items.stream().map(i -> i.getSeat().getId()).toList();
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(seatIds, order.getMatch().getId());

        if (order.getStatus() == OrderStatus.PAID) {
            if (!order.getMatch().getKickoffAt().isAfter(now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Cannot cancel a paid order after match kickoff");
            }
            List<Ticket> tickets = ticketStore.findByOrderId(orderId);
            for (Ticket ticket : tickets) {
                if (ticket.getStatus() != TicketStatus.VALID) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Cannot cancel order because ticket " + ticket.getId() + " is " + ticket.getStatus());
                }
                ticket.setStatus(TicketStatus.CANCELLED);
            }
            ticketStore.saveAll(tickets);
            order.setPaymentStatus(PaymentStatus.REFUNDED);
            order.setRefundedAt(now);
        }

        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelledAt(now);
        orderRepository.saveAndFlush(order);

        for (Seat seat : seats) {
            if (seat.getStatus() != com.backend.seat.enums.SeatStatus.AVAILABLE) {
                seat.release();
            }
        }
        seatRepository.saveAll(seats);

        log.info("Order cancelled: id={}, paymentStatus={}", orderId, order.getPaymentStatus());
        return orderMapper.toResponse(
                orderRepository.findWithDetailsById(orderId).orElse(order), items);
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void cancelExpiredPendingOrders() {
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDateTime cutoff = now.minus(Order.PENDING_TTL);
        List<Order> expired = orderRepository.findExpiredPendingOrders(OrderStatus.PENDING, cutoff);
        for (Order order : expired) {
            order.setStatus(OrderStatus.CANCELLED);
            order.setCancelledAt(now);
            List<OrderItem> items = orderItemRepository.findByOrderId(order.getId());
            List<Integer> seatIds = items.stream().map(i -> i.getSeat().getId()).toList();
            List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(seatIds, order.getMatch().getId());
            for (Seat seat : seats) {
                if (seat.isLockedBy(order.getUser().getId(), now) || seat.isEffectivelyAvailable(now)) {
                    seat.release();
                }
            }
            seatRepository.saveAll(seats);
            orderRepository.save(order);
        }
        if (!expired.isEmpty()) {
            log.info("Cancelled {} expired pending orders", expired.size());
        }
    }

    private void ensureOwnerOrAdmin(Order order, AuthenticatedUser currentUser) {
        if (currentUser.role() != Role.ADMIN && !order.getUser().getId().equals(currentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }
    }
}
