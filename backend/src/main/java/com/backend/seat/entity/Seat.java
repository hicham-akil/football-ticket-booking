package com.backend.seat.entity;

import com.backend.match.entity.Match;
import com.backend.seat.enums.SeatStatus;
import com.backend.user.entity.User;
import com.backend.zone.entity.Zone;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;


@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "seats")
public class Seat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "match_id", nullable = false)
    private Match match;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "zone_id", nullable = false)
    private Zone zone;

    @Column(name = "seat_row", nullable = false)
    private Integer seatRow;

    @Column(name = "seat_number", nullable = false)
    private Integer seatNumber;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    // The live offer may move, but the accepted price survives the entire hold.
    @Column(name = "reserved_price", precision = 10, scale = 2)
    private BigDecimal reservedPrice;

    public BigDecimal acceptedPrice() {
        return reservedPrice == null ? price : reservedPrice;
    }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SeatStatus status;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "locked_by")
    private User lockedBy;

    @Column(name = "lock_expires_at")
    private LocalDateTime lockExpiresAt;

    @Column(name = "pending_order_id")
    private Integer pendingOrderId;

    @Column(name = "hold_id", length = 36, columnDefinition = "char(36)")
    private String holdId;

    public void attachOrder(Integer orderId, LocalDateTime deadline) {
        this.pendingOrderId = orderId;
        this.lockExpiresAt = deadline;
    }

    public void lock(User user, LocalDateTime expiresAt, LocalDateTime now, String holdId) {
        this.holdId = holdId;
        if (isEffectivelyAvailable(now)) reservedPrice = price;
        this.pendingOrderId = null;
        this.status = SeatStatus.LOCKED;
        this.lockedBy = user;
        this.lockExpiresAt = expiresAt;
    }

    public void release() {
        reservedPrice = null;
        this.pendingOrderId = null;
        this.status = SeatStatus.AVAILABLE;
        this.lockedBy = null;
        this.lockExpiresAt = null;
        this.holdId = null;
    }

    public void markSold() {
        this.pendingOrderId = null;
        this.status = SeatStatus.SOLD;
        this.lockedBy = null;
        this.lockExpiresAt = null;
        this.holdId = null;
    }

    public boolean isEffectivelyAvailable(LocalDateTime now) {
        return this.status == SeatStatus.AVAILABLE
                || (this.status == SeatStatus.LOCKED && this.lockExpiresAt != null && !this.lockExpiresAt.isAfter(now));
    }

    public boolean isLockedBy(Integer userId, LocalDateTime now) {
        return this.status == SeatStatus.LOCKED
                && this.lockedBy != null
                && this.lockedBy.getId().equals(userId)
                && this.lockExpiresAt != null
                && this.lockExpiresAt.isAfter(now);
    }
}