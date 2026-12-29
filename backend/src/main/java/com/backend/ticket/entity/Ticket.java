package com.backend.ticket.entity;

import com.backend.order.entity.Order;
import com.backend.seat.entity.Seat;
import com.backend.ticket.enums.TicketStatus;
import com.backend.user.entity.User;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "tickets")
public class Ticket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "seat_id", nullable = false)
    private Seat seat;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(name = "original_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal originalPrice;

    @Column(name = "price_paid", nullable = false, precision = 10, scale = 2)
    private BigDecimal pricePaid;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TicketStatus status = TicketStatus.VALID;

    @Column(name = "qr_token", nullable = false, unique = true, columnDefinition = "CHAR(36)")
    private String qrToken;

    @Column(name = "active_seat_id", insertable = false, updatable = false)
    private Integer activeSeatId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    @Column(name = "refund_amount", precision = 10, scale = 2)
    private BigDecimal refundAmount;

    @Column(name = "refunded_at")
    private LocalDateTime refundedAt;

    public void cancelAndRefund(LocalDateTime now) {
        if (status != TicketStatus.VALID && status != TicketStatus.FOR_SALE)
            throw new IllegalStateException("Only an unused ticket can be refunded");
        status = TicketStatus.CANCELLED;
        refundAmount = pricePaid;
        refundedAt = now;
    }

    public static Ticket create(Order order, Seat seat, User owner, BigDecimal originalPrice, String qrToken) {
        Ticket ticket = new Ticket();
        ticket.order = order;
        ticket.seat = seat;
        ticket.owner = owner;
        ticket.originalPrice = originalPrice;
        ticket.pricePaid = originalPrice;
        ticket.status = TicketStatus.VALID;
        ticket.qrToken = qrToken;
        return ticket;
    }
}
