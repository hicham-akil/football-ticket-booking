package com.backend.order.service;

import com.backend.common.exception.BookingConflict;
import com.backend.common.ListSort;

import com.backend.common.response.PagedResponse;
import com.backend.match.entity.Match;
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
import org.springframework.transaction.annotation.Isolation;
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
    private final org.springframework.context.ApplicationEventPublisher events;
    private final TicketAllowance allowance;
    private final PaymentAttempts attempts;
    private final PaymentMode paymentMode;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderResponse createOrder(Integer userId, CreateOrderRequest request) {
        return createOrder(userId, request, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderResponse createOrder(Integer userId, CreateOrderRequest request, String key) {
        if (key != null && !key.matches("[A-Za-z0-9._:-]{1,128}")) {
            throw new com.backend.common.exception.InvalidFieldException("requestKey", "Invalid order request key");
        }
        Match match = matchRepository.findGuardedById(request.matchId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        // Serialize requests for one buyer before reading prior orders or counting tickets.
        User user = userRepository.lockSupporter(userId);
        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        if (key != null) {
            var prior = orderRepository.findByUserIdAndRequestKey(userId, key);
            if (prior.isPresent()) {
                return replay(prior.get(), userId, request.matchId(), uniqueSeatIds);
            }
        }
        if (!match.isPublished()
                || !match.getStatus().allowsBooking()) {
            throw new BookingConflict(BookingConflict.Code.BOOKING_CLOSED, "Match is not open for booking");
        }
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, match.getId());
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        if (!match.getKickoffAt().isAfter(now)) {
            throw new BookingConflict(BookingConflict.Code.BOOKING_CLOSED, "Match kickoff has already passed");
        }
        var attached = seats.stream().map(Seat::getPendingOrderId).filter(java.util.Objects::nonNull).findFirst();
        if (attached.isPresent()) {
            if (seats.stream().allMatch(seat -> attached.get().equals(seat.getPendingOrderId()))) {
                return replay(orderRepository.findById(attached.get()).orElseThrow(),
                        userId, request.matchId(), uniqueSeatIds);
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Seats already belong to another order");
        }
        allowance.requireCapacity(userId, match, now, 0);

        BigDecimal total = BigDecimal.ZERO;
        for (Seat seat : seats) {
            if (!seat.isLockedBy(userId, now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat " + seat.getId() + " must be actively locked by you before creating an order");
            }
            total = total.add(seat.acceptedPrice());
        }

        Order order = Order.create(user, match, total);
        order.setRequestKey(key);
        orderRepository.saveAndFlush(order);
        List<OrderItem> items = seats.stream()
                .map(seat -> OrderItem.create(order, seat, seat.acceptedPrice()))
                .toList();
        orderItemRepository.saveAll(items);

        // Only the first checkout starts the payment window.
        var deadline = order.getOrderedAt().plus(Order.PENDING_TTL);
        var lockExpiry = deadline.isBefore(match.getKickoffAt()) ? deadline : match.getKickoffAt();
        seats.forEach(seat -> seat.attachOrder(order.getId(), lockExpiry));
        seatRepository.saveAll(seats);

        Order loaded = orderRepository.findWithDetailsById(order.getId()).orElse(order);
        List<OrderItem> loadedItems = orderItemRepository.findByOrderId(order.getId());
        log.info("Order created: id={}, matchId={}", order.getId(), match.getId());
        return orderMapper.toResponse(loaded, loadedItems);
    }

    @Transactional(readOnly = true)
    public OrderResponse byRequest(Integer userId, String key) {
        var order = orderRepository.findByUserIdAndRequestKey(userId, key)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        return orderMapper.toResponse(order, orderItemRepository.findByOrderId(order.getId()));
    }

    private OrderResponse replay(Order order, Integer userId, Integer matchId, Set<Integer> seatIds) {
        if (!order.getUser().getId().equals(userId) || !order.getMatch().getId().equals(matchId)
                || !seatIds.equals(Set.copyOf(orderItemRepository.seatIds(order.getId())))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order request does not match the reservation");
        }
        return orderMapper.toResponse(order, orderItemRepository.findByOrderId(order.getId()));
    }

    private List<Seat> lockSeats(Order order) {
        var ids = orderItemRepository.seatIds(order.getId());
        var seats = seatRepository.findByIdInAndMatchIdForUpdate(ids, order.getMatch().getId());
        if (ids.isEmpty() || seats.size() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Incomplete order inventory");
        }
        return seats;
    }

    public PagedResponse<OrderResponse> getMyOrders(Integer userId,
                                                  OrderStatus status,
                                                  PaymentStatus paymentStatus,
                                                  Pageable pageable) {
        pageable = listingPage(pageable);
        var orders = orderRepository.findByUserIdAndFilters(userId, status, paymentStatus,
                LocalDateTime.now(clock).minus(Order.PENDING_TTL), LocalDateTime.now(clock), pageable);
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

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderResponse pay(Integer orderId, AuthenticatedUser currentUser, PaymentRequest request) {
        paymentMode.requireSandbox();
        guardOrder(orderId);
        userRepository.lockSupporter(currentUser.id());
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        ensureOwnerOrAdmin(order, currentUser);

        String reference = request.paymentReference().trim();
        if (order.getStatus() == OrderStatus.PAID) {
            if (request.accepted() && reference.equals(order.getPaymentReference())) {
                return orderMapper.toResponse(
                        orderRepository.findWithDetailsById(orderId).orElse(order),
                        orderItemRepository.findByOrderId(orderId));
            }
            throw new BookingConflict(BookingConflict.Code.ORDER_ALREADY_PAID, "Order is already paid with a different reference");
        }
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is not pending payment");
        }

        orderRepository.findByPaymentReference(reference)
                .filter(existing -> !existing.getId().equals(orderId))
                .ifPresent(existing -> {
                    throw new BookingConflict(BookingConflict.Code.PAYMENT_REFERENCE_USED, "Payment reference already used");
                });

        List<Seat> seats = lockSeats(order);
        LocalDateTime now = LocalDateTime.now(clock);
        Match match = order.getMatch();
        if (!match.isPublished() || !match.getKickoffAt().isAfter(now)
                || !match.getStatus().allowsBooking()
                || !order.getOrderedAt().plus(Order.PENDING_TTL).isAfter(now)
                || seats.stream().anyMatch(seat -> !orderId.equals(seat.getPendingOrderId())
                        || !seat.isLockedBy(order.getUser().getId(), now))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is no longer payable");
        }
        allowance.requireCapacity(order.getUser().getId(), match, now, 0);
        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        if (items.stream().map(OrderItem::getPrice).reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add)
                .compareTo(order.getTotalAmount()) != 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order total does not match reserved prices");
        }
        if (!request.accepted() && reference.equals(order.getPaymentReference())
                && order.getPaymentStatus() == PaymentStatus.DECLINED) {
            return orderMapper.toResponse(order, items);
        }
        attempts.record("ORDER", reference, orderId, order.getUser().getId(), order.getTotalAmount(), request.accepted());
        if (!request.accepted()) {
            order.setPaymentStatus(PaymentStatus.DECLINED);
            order.setPaymentReference(reference);
            orderRepository.saveAndFlush(order);
            return orderMapper.toResponse(
                    orderRepository.findWithDetailsById(orderId).orElse(order), items);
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

        events.publishEvent(com.backend.order.service.BookingConfirmed.paid(
                order.getUser().getEmail(), "Order #" + orderId, match, tickets.size(), order.getTotalAmount()));
        log.info("Order paid: id={}, ticketsIssued={}", orderId, tickets.size());
        return orderMapper.toResponse(
                orderRepository.findWithDetailsById(orderId).orElse(order), items);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public OrderResponse cancel(Integer orderId, AuthenticatedUser currentUser) {
        guardOrder(orderId);
        Order order = orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
        ensureOwnerOrAdmin(order, currentUser);

        if (order.getStatus() == OrderStatus.EXPIRED || (order.getStatus() == OrderStatus.PENDING
                && !order.getOrderedAt().plus(Order.PENDING_TTL).isAfter(LocalDateTime.now(clock)))) {
            throw new BookingConflict(BookingConflict.Code.ORDER_EXPIRED, "Order has expired");
        }
        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order is already cancelled");
        }

        List<Seat> seats = lockSeats(order);
        LocalDateTime now = LocalDateTime.now(clock);
        List<OrderItem> items = orderItemRepository.findByOrderId(orderId);
        boolean paid = order.getStatus() == OrderStatus.PAID;
        if (paid) {
            if (!order.getMatch().getKickoffAt().isAfter(now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Cannot cancel a paid order after match kickoff");
            }
            List<Ticket> tickets = ticketStore.lockByOrderId(orderId);
            if (ticketStore.wasTransferred(orderId) || tickets.size() != seats.size() || tickets.stream().anyMatch(ticket ->
                    !ticket.getOwner().getId().equals(order.getUser().getId()))
                    || seats.stream().anyMatch(seat -> seat.getStatus() != com.backend.seat.enums.SeatStatus.SOLD)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Ticket ownership or inventory has changed");
            }
            for (Ticket ticket : tickets) {
                if (ticket.getStatus() != TicketStatus.VALID) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Cannot cancel order because ticket " + ticket.getId() + " is " + ticket.getStatus());
                }
                ticket.cancelAndRefund(now);
            }
            ticketStore.saveAll(tickets);
            order.setPaymentStatus(PaymentStatus.REFUNDED);
            order.setRefundAmount(order.getTotalAmount());
            order.setRefundedAt(now);
        }

        order.setStatus(OrderStatus.CANCELLED);
        order.setCancelledAt(now);
        orderRepository.saveAndFlush(order);

        for (Seat seat : seats) {
            if (paid || orderId.equals(seat.getPendingOrderId())) {
                seat.release();
            }
        }
        seatRepository.saveAll(seats);

        log.info("Order cancelled: id={}, paymentStatus={}", orderId, order.getPaymentStatus());
        return orderMapper.toResponse(
                orderRepository.findWithDetailsById(orderId).orElse(order), items);
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void cancelExpiredPendingOrders() {
        LocalDateTime now = LocalDateTime.now(clock);
        LocalDateTime cutoff = now.minus(Order.PENDING_TTL);
        var expired = orderRepository.expiredIds(OrderStatus.PENDING, cutoff, now, Pageable.ofSize(100));
        for (Integer id : expired) {
            var order = orderRepository.findByIdForUpdate(id).orElseThrow();
            if (order.getStatus() != OrderStatus.PENDING || (order.getOrderedAt().isAfter(cutoff) && order.getMatch().getKickoffAt().isAfter(now))) continue;
            for (Seat seat : lockSeats(order)) {
                if (id.equals(seat.getPendingOrderId())) seat.release();
            }
            order.setStatus(OrderStatus.EXPIRED);
        }
        if (!expired.isEmpty()) {
            log.info("Expired {} pending orders", expired.size());
        }
    }

    private void guardOrder(Integer orderId) {
        matchRepository.guardOrder(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }

    private void ensureOwnerOrAdmin(Order order, AuthenticatedUser currentUser) {
        if (currentUser.role() != Role.ADMIN && !order.getUser().getId().equals(currentUser.id())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied");
        }
    }
    private Pageable listingPage(Pageable page) {
        ListSort.validate(page, "id", "orderedAt", "paidAt", "status", "paymentStatus", "totalAmount", "cancelledAt", "updatedAt");
        return ListSort.stable(page, org.springframework.data.domain.Sort.by("orderedAt", "id").descending());
    }
}
