package com.backend.seat.service;

import com.backend.common.exception.BookingConflict;
import com.backend.common.ListSort;

import com.backend.common.response.PagedResponse;
import com.backend.match.entity.Match;
import com.backend.match.repository.match.MatchRepository;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.dto.seat.SeatLockResponse;
import com.backend.seat.dto.seat.SeatResponse;
import com.backend.seat.dto.zone.ZoneAvailabilityResponse;
import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.mapper.SeatMapper;
import com.backend.seat.repository.SeatRepository;
import com.backend.user.entity.User;
import com.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SeatService {

    private static final Duration LOCK_DURATION = Duration.ofMinutes(10);

    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final SeatRepository seatRepository;
    private final com.backend.order.service.TicketAllowance allowance;
    private final MatchRepository matchRepository;
    private final UserRepository userRepository;
    private final SeatMapper seatMapper;
    private final Clock clock;

    // Separate simultaneous holds in different stands. Never extend a deadline on read.
    public java.util.List<SeatLockResponse> recoverable(Integer buyer) {
        record Hold(String id, Integer match, Integer zone, LocalDateTime expiry) {}
        var now = LocalDateTime.now(clock);
        var groups = seatRepository.recoverable(buyer, now).stream().collect(java.util.stream.Collectors.groupingBy(
                seat -> new Hold(seat.getHoldId(), seat.getMatch().getId(), seat.getZone().getId(), seat.getLockExpiresAt()),
                java.util.LinkedHashMap::new, java.util.stream.Collectors.toList()));
        return groups.entrySet().stream().map(group -> new SeatLockResponse(
                group.getKey().match(), group.getKey().expiry(),
                group.getValue().stream().map(seat -> seatMapper.toResponse(seat, now)).toList())).toList();
    }

    public record SuggestedSeat(int id, int page) {}

    // Find the first run by physical position. Compute pages only for the
    // requested seats, in the grid's existing ID order (100 seats per page).
    public List<SuggestedSeat> suggest(int matchId, int zoneId, int count) {
        var match = findPublished(matchId);
        requireBookable(match);
        if (match.isSalesPaused()) throw new BookingConflict(BookingConflict.Code.SALES_PAUSED, "Ticket sales are paused.");
        if (count < 2 || count > Math.min(10, match.getMaxTicketsPerUser()))
            throw new com.backend.common.exception.InvalidFieldException("count", "Choose two or more seats within the match limit.");
        var now = LocalDateTime.now(clock);
        return jdbc.query("""
                SELECT s.id, (SELECT COUNT(*) FROM seats earlier
                    WHERE earlier.match_id=s.match_id AND earlier.zone_id=s.zone_id AND earlier.id<s.id) DIV 100
                FROM (
                    SELECT a.match_id, a.zone_id, a.seat_row, a.seat_number
                    FROM seats a WHERE a.match_id=? AND a.zone_id=?
                      AND (a.status='AVAILABLE' OR (a.status='LOCKED' AND a.lock_expires_at<=?))
                      AND (SELECT COUNT(*) FROM seats n
                           WHERE n.match_id=a.match_id AND n.zone_id=a.zone_id AND n.seat_row=a.seat_row
                             AND n.seat_number BETWEEN a.seat_number AND a.seat_number + ? - 1
                             AND (n.status='AVAILABLE' OR (n.status='LOCKED' AND n.lock_expires_at<=?)))=?
                    ORDER BY a.seat_row, a.seat_number LIMIT 1
                ) first_seat JOIN seats s ON s.match_id=first_seat.match_id AND s.zone_id=first_seat.zone_id
                    AND s.seat_row=first_seat.seat_row
                    AND s.seat_number BETWEEN first_seat.seat_number AND first_seat.seat_number + ? - 1
                ORDER BY s.seat_number LIMIT 10
                """, (rs, row) -> new SuggestedSeat(rs.getInt(1), rs.getInt(2)),
                matchId, zoneId, now, count, now, count, count);
    }

    public PagedResponse<SeatResponse> getMatchSeats(Integer matchId,
                                                     Integer zoneId,
                                                     SeatStatus status,
                                                     Pageable pageable) {
        Match match = findPublished(matchId);
        LocalDateTime now = LocalDateTime.now(clock);

        ListSort.validate(pageable, "id", "seatRow", "seatNumber", "price", "status", "zone.id", "zone.name", "lockExpiresAt");
        pageable = ListSort.stable(pageable);
        Page<Seat> page = seatRepository.inventory(matchId, zoneId, status, now, pageable);
        return PagedResponse.from(page.map(seat -> seatMapper.toResponse(seat, now)));
    }

    public PagedResponse<ZoneAvailabilityResponse> getZoneAvailability(Integer matchId, Pageable pageable) {
        findPublished(matchId);
        LocalDateTime now = LocalDateTime.now(clock);
        ListSort.validate(pageable, "zoneId", "zoneName", "price", "totalSeats", "availableSeats", "lockedSeats", "soldSeats");
        pageable = ListSort.stable(pageable, org.springframework.data.domain.Sort.by("zoneName"), "zoneId");
        return PagedResponse.from(seatRepository.findZoneAvailability(matchId, now, pageable)
                .map(p -> new ZoneAvailabilityResponse(
                        p.getZoneId(),
                        p.getZoneName(),
                        p.getPrice(),
                        p.getTotalSeats(),
                        p.getAvailableSeats(),
                        p.getLockedSeats(),
                        p.getSoldSeats()
                )));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public SeatLockResponse lockSeats(Integer matchId, Integer userId, SeatLockRequest request) {
        Match match = matchRepository.findGuardedById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        User user = userRepository.lockSupporter(userId);

        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, matchId);
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        requireBookable(match);
        long additional = seats.stream().filter(s -> !s.isLockedBy(userId, now)).count();

        for (Seat seat : seats) {
            if (!seat.isEffectivelyAvailable(now) && (seat.getPendingOrderId() != null || !seat.isLockedBy(userId, now))) {
                throw new BookingConflict(BookingConflict.Code.SEAT_UNAVAILABLE,
                        "Seat " + seat.getId() + " is not available");
            }
        }

        if (request.expectedPrices() != null && (!request.expectedPrices().keySet().equals(uniqueSeatIds)
                || seats.stream().anyMatch(seat -> request.expectedPrices().get(seat.getId()).compareTo(
                seat.isEffectivelyAvailable(now) ? seat.getPrice() : seat.acceptedPrice()) != 0))) {
            throw new BookingConflict(BookingConflict.Code.PRICE_CHANGED, "Seat prices changed. Review your selection.");
        }
        LocalDateTime expiresAt;
        if (additional != seats.size()) {
            // A retry can recover the exact same hold, never extend or merge it.
            var first = seats.getFirst();
            String holdId = first.getHoldId();
            expiresAt = first.getLockExpiresAt();
            if (additional != 0 || seats.stream().anyMatch(seat ->
                    !java.util.Objects.equals(holdId, seat.getHoldId())
                            || !first.getLockExpiresAt().equals(seat.getLockExpiresAt()))
                    || (holdId != null && seatRepository.countByHoldId(holdId) != seats.size()))
                throw new BookingConflict(BookingConflict.Code.HOLD_EXISTS, "Review your existing reservation first.");
        } else {
            if (match.isSalesPaused())
                throw new BookingConflict(BookingConflict.Code.SALES_PAUSED, "Ticket sales are paused.");
            allowance.requireCapacity(userId, match, now, additional);
            var deadline = now.plus(LOCK_DURATION).withNano(0);
            expiresAt = deadline.isBefore(match.getKickoffAt()) ? deadline : match.getKickoffAt();
            String holdId = java.util.UUID.randomUUID().toString();
            for (Seat seat : seats) seat.lock(user, expiresAt, now, holdId);
            seatRepository.saveAll(seats);
        }

        log.info("Locked {} seats for matchId={}", seats.size(), matchId);
        List<SeatResponse> responses = seats.stream()
                .map(s -> seatMapper.toResponse(s, now))
                .toList();
        return new SeatLockResponse(matchId, expiresAt, responses);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void unlockSeats(Integer matchId, Integer userId, SeatLockRequest request) {
        matchRepository.findGuardedById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, matchId);
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        for (Seat seat : seats) {
            if (seat.getPendingOrderId() != null || !seat.isLockedBy(userId, now)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat " + seat.getId() + " is not currently locked by you");
            }
            seat.release();
        }
        seatRepository.saveAll(seats);
        log.info("Unlocked {} seats for matchId={}", seats.size(), matchId);
    }

    @Scheduled(fixedDelay = 60_000)
    @Transactional
    public void releaseExpiredSeatLocks() {
        int released = seatRepository.releaseExpiredLocks(LocalDateTime.now(clock));
        if (released > 0) {
            log.info("Released {} expired seat locks", released);
        }
    }

    private Match findPublished(Integer matchId) {
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isPublished()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return match;
    }

    private void requireBookable(Match match) {
        if (!match.isPublished()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        if (!match.getStatus().allowsBooking()) {
            throw new BookingConflict(BookingConflict.Code.BOOKING_CLOSED, "Match is not open for booking");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
            throw new BookingConflict(BookingConflict.Code.BOOKING_CLOSED, "Match kickoff has already passed");
        }
    }
}
