package com.backend.order.repository;

import com.backend.order.entity.Order;
import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Integer> {

    @EntityGraph(attributePaths = {"match", "match.homeTeam", "match.awayTeam", "match.competition", "match.stadium"})
    Page<Order> findByUserIdOrderByOrderedAtDesc(Integer userId, Pageable pageable);

    @EntityGraph(attributePaths = {"match", "match.homeTeam", "match.awayTeam", "match.competition", "match.stadium"})
    @Query("""
            SELECT o FROM Order o
            WHERE o.user.id = :userId
              AND (:status IS NULL OR
                  (o.status = :status AND (o.status <> 'PENDING' OR (o.orderedAt > :cutoff AND o.match.kickoffAt > :now))) OR
                  (:status = com.backend.order.enums.OrderStatus.EXPIRED AND o.status = 'PENDING' AND (o.orderedAt <= :cutoff OR o.match.kickoffAt <= :now)))
              AND (:paymentStatus IS NULL OR o.paymentStatus = :paymentStatus)
            """)
    Page<Order> findByUserIdAndFilters(@Param("userId") Integer userId,
                                       @Param("status") OrderStatus status,
                                       @Param("paymentStatus") PaymentStatus paymentStatus,
                                       @Param("cutoff") LocalDateTime cutoff, @Param("now") LocalDateTime now,
                                       Pageable pageable);

    @EntityGraph(attributePaths = {"user", "match", "match.homeTeam", "match.awayTeam", "match.competition", "match.stadium"})
    Optional<Order> findWithDetailsById(Integer id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Integer id);

    Optional<Order> findByUserIdAndRequestKey(Integer userId, String requestKey);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Order o where o.match.id = :id and o.status in ('PENDING','PAID') order by o.id")
    List<Order> lockOpenByMatch(Integer id);

    boolean existsByMatchId(Integer matchId);

    Optional<Order> findByPaymentReference(String paymentReference);

    @Query("SELECT o.id FROM Order o WHERE o.status = :status AND (o.orderedAt <= :cutoff OR o.match.kickoffAt <= :now) ORDER BY o.id")
    List<Integer> expiredIds(@Param("status") OrderStatus status, @Param("cutoff") LocalDateTime cutoff, @Param("now") LocalDateTime now,
                             Pageable pageable);
}
