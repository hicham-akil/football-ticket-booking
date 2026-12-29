package com.backend.seat.repository;

import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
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
import java.util.Collection;
import java.util.List;

public interface SeatRepository extends JpaRepository<Seat, Integer> {

    long countByHoldId(String holdId);

    @Modifying
    @Query("UPDATE Seat s SET s.status = 'AVAILABLE', s.lockedBy = null, s.lockExpiresAt = null, s.holdId = null, s.pendingOrderId = null, s.reservedPrice = null WHERE s.match.id = :match AND s.status = 'LOCKED' AND s.lockExpiresAt <= :now")
    int clearStaleHolds(Integer match, LocalDateTime now);

    boolean existsByMatchId(Integer matchId);

    boolean existsByZoneId(Integer zoneId);

    @EntityGraph(attributePaths = {"zone", "match"})
    @Query("""
            SELECT s FROM Seat s WHERE s.lockedBy.id = :buyer AND s.status = 'LOCKED'
              AND s.pendingOrderId IS NULL AND s.lockExpiresAt > :now
              AND s.match.published = true AND s.match.kickoffAt > :now
              AND s.match.status IN ('TIMED','SCHEDULED')
            ORDER BY s.lockExpiresAt, s.id
            """)
    List<Seat> recoverable(@Param("buyer") Integer buyer, @Param("now") LocalDateTime now);

    long countByMatchId(Integer matchId);

    boolean existsByMatchIdAndStatusNot(Integer matchId, SeatStatus status);

    @Modifying
    @Query("DELETE FROM Seat s WHERE s.match.id = :matchId")
    void deleteByMatchId(@Param("matchId") Integer matchId);

    @EntityGraph(attributePaths = {"zone"})
    Page<Seat> findByMatchId(Integer matchId, Pageable pageable);

    @EntityGraph(attributePaths = {"zone"})
    Page<Seat> findByMatchIdAndZoneId(Integer matchId, Integer zoneId, Pageable pageable);

    @EntityGraph(attributePaths = {"zone"})
    Page<Seat> findByMatchIdAndStatus(Integer matchId, SeatStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"zone"})
    Page<Seat> findByMatchIdAndZoneIdAndStatus(Integer matchId, Integer zoneId, SeatStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"zone"})
    @Query("""
            SELECT s FROM Seat s WHERE s.match.id = :match AND (:zone IS NULL OR s.zone.id = :zone)
            AND (:status IS NULL OR
              (s.status = :status AND (s.status <> 'LOCKED' OR s.lockExpiresAt > :now))
              OR (:status = com.backend.seat.enums.SeatStatus.AVAILABLE AND s.status = 'LOCKED' AND s.lockExpiresAt <= :now))
            """)
    Page<Seat> inventory(@Param("match") Integer match, @Param("zone") Integer zone,
                         @Param("status") SeatStatus status, @Param("now") LocalDateTime now, Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Seat s WHERE s.id IN :seatIds AND s.match.id = :matchId ORDER BY s.id ASC")
    List<Seat> findByIdInAndMatchIdForUpdate(@Param("seatIds") Collection<Integer> seatIds,
                                             @Param("matchId") Integer matchId);

    @Query("SELECT COUNT(s) FROM Seat s WHERE s.match.id = :matchId AND s.lockedBy.id = :userId AND s.status = 'LOCKED' AND s.lockExpiresAt > :now")
    long countActiveLocksByUserAndMatch(@Param("userId") Integer userId,
                                        @Param("matchId") Integer matchId,
                                        @Param("now") LocalDateTime now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Seat s where s.match.id = :id and s.status <> 'AVAILABLE' order by s.id")
    List<Seat> lockAllocated(Integer id);

    @Modifying
    @Query("UPDATE Seat s SET s.status = 'AVAILABLE', s.lockedBy = null, s.lockExpiresAt = null, s.pendingOrderId = null, s.holdId = null, s.reservedPrice = null WHERE s.status = 'LOCKED' AND s.lockExpiresAt <= :now")
    int releaseExpiredLocks(@Param("now") LocalDateTime now);

    @Query(value = """
            SELECT s.zone.id AS zoneId,
                   s.zone.name AS zoneName,
                   MIN(s.price) AS price,
                   COUNT(s) AS totalSeats,
                   SUM(CASE WHEN s.status = 'AVAILABLE' OR (s.status = 'LOCKED' AND s.lockExpiresAt <= :now) THEN 1L ELSE 0L END) AS availableSeats,
                   SUM(CASE WHEN s.status = 'LOCKED' AND s.lockExpiresAt > :now THEN 1L ELSE 0L END) AS lockedSeats,
                   SUM(CASE WHEN s.status = 'SOLD' THEN 1L ELSE 0L END) AS soldSeats
            FROM Seat s
            WHERE s.match.id = :matchId
            GROUP BY s.zone.id, s.zone.name
            ORDER BY s.zone.name ASC, s.zone.id ASC
            """,
            countQuery = "SELECT COUNT(DISTINCT s.zone.id) FROM Seat s WHERE s.match.id = :matchId")
    Page<ZoneAvailabilityProjection> findZoneAvailability(@Param("matchId") Integer matchId,
                                                           @Param("now") LocalDateTime now,
                                                           Pageable pageable);

    @Query("""
            SELECT s.match.id AS matchId, MIN(s.price) AS fromPrice, COUNT(s) AS availableSeats
            FROM Seat s
            WHERE s.match.id IN :ids
              AND (s.status = 'AVAILABLE' OR (s.status = 'LOCKED' AND s.lockExpiresAt <= :now))
            GROUP BY s.match.id
            """)
    List<Inventory> inventory(@Param("ids") Collection<Integer> ids, @Param("now") LocalDateTime now);

    interface Inventory {
        Integer getMatchId();
        BigDecimal getFromPrice();
        long getAvailableSeats();
    }

    interface ZoneAvailabilityProjection {
        Integer getZoneId();
        String getZoneName();
        BigDecimal getPrice();
        long getTotalSeats();
        long getAvailableSeats();
        long getLockedSeats();
        long getSoldSeats();
    }
}
