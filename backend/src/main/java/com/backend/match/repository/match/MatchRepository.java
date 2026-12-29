package com.backend.match.repository.match;

import com.backend.match.entity.Match;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MatchRepository extends JpaRepository<Match, Integer>, JpaSpecificationExecutor<Match> {

    // Lifecycle writers exclude all inventory changes. Independent purchases
    // can share this guard and still lock buyers, orders and individual seats.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Match> findLockedById(Integer id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Match> findLockedByApiId(Integer apiId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    Optional<Match> findGuardedById(Integer id);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select m from Match m where m.id = (select o.match.id from Order o where o.id = :id)")
    Optional<Match> guardOrder(Integer id);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select m from Match m where m.id = (select t.seat.match.id from Ticket t where t.id = :id)")
    Optional<Match> guardTicket(Integer id);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select m from Match m where m.id = (select r.ticket.seat.match.id from ResaleListing r where r.id = :id)")
    Optional<Match> guardListing(Integer id);

    record MatchOption(Integer id, String homeTeamName, String awayTeamName) {}

    @Query("""
            select m.id, m.homeTeam.name, m.awayTeam.name from Match m
            where m.published = true and m.kickoffAt > :now
              and m.status in ('SCHEDULED', 'TIMED')
            order by m.kickoffAt, m.id
            """)
    Page<MatchOption> findPublicOptions(java.time.LocalDateTime now, Pageable pageable);

    Optional<Match> findByApiId(Integer apiId);

    @Override
    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Page<Match> findAll(Specification<Match> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"competition", "homeTeam", "awayTeam", "stadium"})
    Optional<Match> findWithDetailsById(Integer id);
}