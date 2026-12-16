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

public interface ResaleListingRepository extends JpaRepository<ResaleListing, Integer> {

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "seller"})
    @Query("""
            SELECT r FROM ResaleListing r
            WHERE r.status = 'ACTIVE'
              AND (:status IS NULL OR r.status = :status)
              AND (:matchId IS NULL OR r.ticket.seat.match.id = :matchId)
              AND (:minPrice IS NULL OR r.price >= :minPrice)
              AND (:maxPrice IS NULL OR r.price <= :maxPrice)
            ORDER BY r.createdAt DESC
            """)
    Page<ResaleListing> findActiveByFilters(@Param("status") ResaleListingStatus status,
                                            @Param("matchId") Integer matchId,
                                            @Param("minPrice") BigDecimal minPrice,
                                            @Param("maxPrice") BigDecimal maxPrice,
                                            Pageable pageable);

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "seller", "buyer"})
    @Query("""
            SELECT r FROM ResaleListing r
            WHERE (r.seller.id = :userId OR r.buyer.id = :userId)
              AND (:status IS NULL OR r.status = :status)
              AND (:matchId IS NULL OR r.ticket.seat.match.id = :matchId)
              AND (:minPrice IS NULL OR r.price >= :minPrice)
              AND (:maxPrice IS NULL OR r.price <= :maxPrice)
            ORDER BY r.createdAt DESC
            """)
    Page<ResaleListing> findByUserInvolvementAndFilters(@Param("userId") Integer userId,
                                                        @Param("status") ResaleListingStatus status,
                                                        @Param("matchId") Integer matchId,
                                                        @Param("minPrice") BigDecimal minPrice,
                                                        @Param("maxPrice") BigDecimal maxPrice,
                                                        Pageable pageable);

    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.zone", "ticket.seat.match", "ticket.seat.match.homeTeam", "ticket.seat.match.awayTeam", "seller", "buyer"})
    Optional<ResaleListing> findWithDetailsById(Integer id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"ticket", "ticket.seat", "ticket.seat.match", "seller", "buyer"})
    @Query("SELECT r FROM ResaleListing r WHERE r.id = :id")
    Optional<ResaleListing> findByIdForUpdate(@Param("id") Integer id);

    Optional<ResaleListing> findByPaymentReference(String paymentReference);

    boolean existsByOldQrToken(String oldQrToken);

    @Modifying
    @Query("UPDATE ResaleListing r SET r.status = 'ACTIVE', r.buyer = null, r.reservedUntil = null WHERE r.status = 'RESERVED' AND r.reservedUntil <= :now")
    int releaseExpiredReservations(@Param("now") LocalDateTime now);
}
