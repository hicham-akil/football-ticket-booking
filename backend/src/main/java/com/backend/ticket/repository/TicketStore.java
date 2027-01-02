package com.backend.ticket.repository;

import com.backend.ticket.entity.Ticket;
import com.backend.ticket.enums.TicketStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public class TicketStore {

    @PersistenceContext
    private EntityManager em;

    public Ticket save(Ticket ticket) {
        if (ticket.getId() == null) {
            em.persist(ticket);
            return ticket;
        }
        return em.merge(ticket);
    }

    public List<Ticket> saveAll(Collection<Ticket> tickets) {
        return tickets.stream().map(this::save).toList();
    }

    public Optional<Ticket> findWithDetailsById(Integer id) {
        List<Ticket> results = em.createQuery("""
                        SELECT t FROM Ticket t
                        JOIN FETCH t.owner
                        JOIN FETCH t.seat s
                        JOIN FETCH s.zone
                        JOIN FETCH s.match m
                        JOIN FETCH m.homeTeam
                        JOIN FETCH m.awayTeam
                        JOIN FETCH m.competition
                        LEFT JOIN FETCH m.stadium
                        WHERE t.id = :id
                        """, Ticket.class)
                .setParameter("id", id)
                .getResultList();
        return results.stream().findFirst();
    }

    public Optional<Ticket> findByIdForUpdate(Integer id) {
        List<Ticket> results = em.createQuery("""
                        SELECT t FROM Ticket t
                        WHERE t.id = :id
                        """, Ticket.class)
                .setParameter("id", id)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultList();
        return results.stream().findFirst();
    }

    public Optional<Ticket> findByQrTokenForUpdate(String qrToken) {
        List<Ticket> results = em.createQuery("""
                        SELECT t FROM Ticket t
                        WHERE t.qrToken = :qrToken
                        """, Ticket.class)
                .setParameter("qrToken", qrToken)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultList();
        return results.stream().findFirst();
    }

    public Page<Ticket> findByOwnerId(Integer ownerId,
                                      TicketStatus status,
                                      Integer matchId,
                                      Pageable pageable) {
        com.backend.common.ListSort.validate(pageable, "createdAt", "id", "pricePaid", "status");
        pageable = com.backend.common.ListSort.stable(pageable,
                org.springframework.data.domain.Sort.by("createdAt", "id").descending());
        String order = pageable.getSort().stream()
                .map(field -> "t." + field.getProperty() + " " + field.getDirection().name())
                .collect(java.util.stream.Collectors.joining(", "));
        long total = em.createQuery("""
                        SELECT COUNT(t) FROM Ticket t
                        WHERE t.owner.id = :ownerId
                          AND (:status IS NULL OR t.status = :status)
                          AND (:matchId IS NULL OR t.seat.match.id = :matchId)
                        """, Long.class)
                .setParameter("ownerId", ownerId)
                .setParameter("status", status)
                .setParameter("matchId", matchId)
                .getSingleResult();

        if (total == 0) {
            return Page.empty(pageable);
        }

        List<Ticket> content = em.createQuery("""
                        SELECT t FROM Ticket t
                        JOIN FETCH t.seat s
                        JOIN FETCH s.zone
                        JOIN FETCH s.match m
                        JOIN FETCH m.homeTeam
                        JOIN FETCH m.awayTeam
                        JOIN FETCH m.competition
                        LEFT JOIN FETCH m.stadium
                        WHERE t.owner.id = :ownerId
                          AND (:status IS NULL OR t.status = :status)
                          AND (:matchId IS NULL OR m.id = :matchId)
                        ORDER BY %s
                        """.formatted(order), Ticket.class)
                .setParameter("ownerId", ownerId)
                .setParameter("status", status)
                .setParameter("matchId", matchId)
                .setFirstResult((int) pageable.getOffset())
                .setMaxResults(pageable.getPageSize())
                .getResultList();

        return new PageImpl<>(content, pageable, total);
    }

    public List<Ticket> lockForCancellation(Integer matchId) {
        return em.createQuery("""
                select t from Ticket t where t.order.match.id = :id and t.status <> 'CANCELLED'
                order by t.id
                """, Ticket.class).setParameter("id", matchId)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE).getResultList();
    }

    public List<Ticket> lockByOrderId(Integer orderId) {
        return em.createQuery("SELECT t FROM Ticket t WHERE t.order.id = :id ORDER BY t.id", Ticket.class)
                .setParameter("id", orderId)
                .setLockMode(LockModeType.PESSIMISTIC_WRITE)
                .getResultList();
    }

    public List<Ticket> findByOrderId(Integer orderId) {
        return em.createQuery("SELECT t FROM Ticket t WHERE t.order.id = :orderId", Ticket.class)
                .setParameter("orderId", orderId)
                .getResultList();
    }

    public boolean wasTransferred(Integer orderId) {
        return !em.createQuery("""
                SELECT r.id FROM ResaleListing r
                WHERE r.ticket.order.id = :orderId AND r.status = 'SOLD'
                """, Integer.class).setParameter("orderId", orderId).setMaxResults(1).getResultList().isEmpty();
    }

    public long countActiveTicketsByOwnerAndMatch(Integer ownerId, Integer matchId) {
        return em.createQuery("""
                        SELECT COUNT(t) FROM Ticket t
                        WHERE t.owner.id = :ownerId
                          AND t.seat.match.id = :matchId
                          AND t.status IN :statuses
                        """, Long.class)
                .setParameter("ownerId", ownerId)
                .setParameter("matchId", matchId)
                .setParameter("statuses", List.of(TicketStatus.VALID, TicketStatus.FOR_SALE, TicketStatus.USED))
                .getSingleResult();
    }
}
