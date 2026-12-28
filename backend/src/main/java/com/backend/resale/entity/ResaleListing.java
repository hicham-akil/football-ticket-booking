package com.backend.resale.entity;

import com.backend.order.enums.PaymentStatus;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.ticket.entity.Ticket;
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
@Table(name = "resale_listings")
public class ResaleListing {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id", nullable = false)
    private Ticket ticket;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "seller_id", nullable = false)
    private User seller;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "buyer_id")
    private User buyer;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ResaleListingStatus status = ResaleListingStatus.ACTIVE;

    @Column(name = "reserved_until")
    private LocalDateTime reservedUntil;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    private PaymentStatus paymentStatus = PaymentStatus.NOT_ATTEMPTED;

    @Column(name = "payment_reference", unique = true, length = 40)
    private String paymentReference;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "transferred_at")
    private LocalDateTime transferredAt;

    @Column(name = "old_qr_token", columnDefinition = "CHAR(36)")
    private String oldQrToken;

    @Column(name = "new_qr_token", columnDefinition = "CHAR(36)")
    private String newQrToken;

    @Column(name = "open_ticket_id", insertable = false, updatable = false)
    private Integer openTicketId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public boolean expiredAt(LocalDateTime now) {
        return status == ResaleListingStatus.RESERVED && reservedUntil != null && !reservedUntil.isAfter(now);
    }

    public static ResaleListing create(Ticket ticket, User seller, BigDecimal price) {
        ResaleListing listing = new ResaleListing();
        listing.ticket = ticket;
        listing.seller = seller;
        listing.price = price;
        listing.status = ResaleListingStatus.ACTIVE;
        listing.paymentStatus = PaymentStatus.NOT_ATTEMPTED;
        return listing;
    }
}
