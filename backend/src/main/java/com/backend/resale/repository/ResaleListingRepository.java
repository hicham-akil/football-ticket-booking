package com.backend.resale.repository;

import com.backend.resale.entity.ResaleListing;
import com.backend.resale.enums.ResaleListingStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.Set;

public interface ResaleListingRepository extends JpaRepository<ResaleListing, Integer> {

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "ticket.seat.match.competition", "ticket.seat.match.stadium", "seller"})
    @Query("""
            SELECT r FROM ResaleListing r
            WHERE (r.status = 'ACTIVE' OR (r.status = 'RESERVED' AND r.reservedUntil <= :now))
              AND :includeActive = true
              AND r.ticket.status = 'FOR_SALE' AND r.ticket.owner = r.seller
              AND r.ticket.seat.match.published = true AND r.ticket.seat.match.salesPaused = false
              AND r.ticket.seat.match.status IN ('SCHEDULED','TIMED')
              AND r.ticket.seat.match.kickoffAt > :now
              AND (:matchId IS NULL OR r.ticket.seat.match.id = :matchId)
              AND (:minPrice IS NULL OR r.price >= :minPrice)
              AND (:maxPrice IS NULL OR r.price <= :maxPrice)
            """)
    Page<ResaleListing> findActiveByFilters(@Param("now") LocalDateTime now,
                                            @Param("includeActive") boolean includeActive,
                                            @Param("matchId") Integer matchId,
                                            @Param("minPrice") BigDecimal minPrice,
                                            @Param("maxPrice") BigDecimal maxPrice,
                                            Pageable pageable);

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "ticket.seat.match.competition", "ticket.seat.match.stadium", "seller", "buyer"})
    @Query("""
            SELECT r FROM ResaleListing r
            WHERE r.seller.id = :userId
              AND (:status IS NULL OR
                   (r.status = :status AND (r.status <> 'RESERVED' OR r.reservedUntil > :now)) OR
                   (:status = com.backend.resale.enums.ResaleListingStatus.ACTIVE AND r.status = 'RESERVED' AND r.reservedUntil <= :now))
              AND (:matchId IS NULL OR r.ticket.seat.match.id = :matchId)
              AND (:minPrice IS NULL OR r.price >= :minPrice)
              AND (:maxPrice IS NULL OR r.price <= :maxPrice)
            """)
    Page<ResaleListing> findBySellerAndFilters(@Param("now") LocalDateTime now,
                                                        @Param("userId") Integer userId,
                                                        @Param("status") ResaleListingStatus status,
                                                        @Param("matchId") Integer matchId,
                                                        @Param("minPrice") BigDecimal minPrice,
                                                        @Param("maxPrice") BigDecimal maxPrice,
                                                        Pageable pageable);

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "ticket.seat.match.competition", "ticket.seat.match.stadium", "seller", "buyer"})
    @Query("""
            SELECT r FROM ResaleListing r WHERE r.buyer.id = :userId AND
            (r.status = 'SOLD' OR (r.status = 'RESERVED' AND r.reservedUntil > :now))
            """)
    Page<ResaleListing> purchases(@Param("userId") Integer userId, @Param("now") LocalDateTime now,
                                  Pageable pageable);

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "ticket.seat.match.competition", "ticket.seat.match.stadium", "seller", "buyer"})
    Optional<ResaleListing> findWithDetailsById(Integer id);

    // Determine eligibility for a whole viewer page without per-listing count queries.
    @Query("""
            SELECT m.id FROM Match m WHERE m.id IN :ids AND
                (SELECT COUNT(t) FROM Ticket t WHERE t.owner.id = :userId AND t.seat.match = m
                 AND t.status IN ('VALID', 'FOR_SALE', 'USED')) +
                (SELECT COUNT(s) FROM Seat s WHERE s.match = m AND s.lockedBy.id = :userId
                 AND s.status = 'LOCKED' AND s.lockExpiresAt > :now) +
                (SELECT COUNT(r) FROM ResaleListing r WHERE r.ticket.seat.match = m AND r.buyer.id = :userId
                 AND r.status = 'RESERVED' AND r.reservedUntil > :now) >= m.maxTicketsPerUser
            """)
    Set<Integer> matchesAtLimit(@Param("ids") Set<Integer> ids, @Param("userId") Integer userId,
                                @Param("now") LocalDateTime now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM ResaleListing r WHERE r.id = :id")
    Optional<ResaleListing> findByIdForUpdate(@Param("id") Integer id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ResaleListing r where r.ticket.order.match.id = :id and r.status <> 'WITHDRAWN' order by r.id")
    java.util.List<ResaleListing> lockForCancellation(Integer id);

    Optional<ResaleListing> findByPaymentReference(String paymentReference);

    @Query("""
            SELECT COUNT(r) FROM ResaleListing r WHERE r.buyer.id = :userId
              AND r.ticket.seat.match.id = :matchId AND r.status = 'RESERVED' AND r.reservedUntil > :now
            """)
    long activeReservations(@Param("userId") Integer userId, @Param("matchId") Integer matchId,
                            @Param("now") LocalDateTime now);

    boolean existsByOldQrToken(String oldQrToken);

    @Modifying
    @Query("UPDATE ResaleListing r SET r.status = 'ACTIVE', r.buyer = null, r.reservedUntil = null, r.paymentStatus = 'NOT_ATTEMPTED', r.paymentReference = null WHERE r.status = 'RESERVED' AND r.reservedUntil <= :now")
    int releaseExpiredReservations(@Param("now") LocalDateTime now);
}
