package com.backend.entities;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.backend.enums.ListingStatus;
import com.backend.enums.PaymentStatus;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "resale_listings")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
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
    private ListingStatus status = ListingStatus.ACTIVE;

    @Column(name = "reserved_until")
    private LocalDateTime reservedUntil;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    private PaymentStatus paymentStatus = PaymentStatus.NOT_ATTEMPTED;

    @Column(name = "payment_reference", length = 40)
    private String paymentReference;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "transferred_at")
    private LocalDateTime transferredAt;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "old_qr_token", length = 36)
    private String oldQrToken;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "new_qr_token", length = 36)
    private String newQrToken;

    @Setter(AccessLevel.NONE)
    @Column(name = "open_ticket_id", insertable = false, updatable = false)
    private Integer openTicketId;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public ResaleListing(Ticket ticket, User seller, BigDecimal price) {
        this.ticket = ticket;
        this.seller = seller;
        this.price = price;
    }
}