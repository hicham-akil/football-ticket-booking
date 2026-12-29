package com.backend.seat.service;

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

    private final SeatRepository seatRepository;
    private final com.backend.order.service.TicketAllowance allowance;
    private final MatchRepository matchRepository;
    private final UserRepository userRepository;
    private final SeatMapper seatMapper;
    private final Clock clock;

    // Separate simultaneous holds in different stands. Never extend a deadline on read.
    public java.util.List<SeatLockResponse> recoverable(Integer buyer) {
        record Hold(Integer match, Integer zone, LocalDateTime expiry) {}
        var now = LocalDateTime.now(clock);
        var groups = seatRepository.recoverable(buyer, now).stream().collect(java.util.stream.Collectors.groupingBy(
                seat -> new Hold(seat.getMatch().getId(), seat.getZone().getId(), seat.getLockExpiresAt()),
                java.util.LinkedHashMap::new, java.util.stream.Collectors.toList()));
        return groups.entrySet().stream().map(group -> new SeatLockResponse(
                group.getKey().match(), group.getKey().expiry(),
                group.getValue().stream().map(seat -> seatMapper.toResponse(seat, now)).toList())).toList();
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
        User user = userRepository.findLockedById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, matchId);
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        requireBookable(match);
        long additional = seats.stream().filter(s -> !s.isLockedBy(userId, now)).count();
        allowance.requireCapacity(userId, match, now, additional);

        for (Seat seat : seats) {
            if (!seat.isEffectivelyAvailable(now) && (seat.getPendingOrderId() != null || !seat.isLockedBy(userId, now))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat " + seat.getId() + " is not available");
            }
        }

        if (request.expectedPrices() != null && (!request.expectedPrices().keySet().equals(uniqueSeatIds)
                || seats.stream().anyMatch(seat -> request.expectedPrices().get(seat.getId()).compareTo(
                seat.isEffectivelyAvailable(now) ? seat.getPrice() : seat.acceptedPrice()) != 0))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Seat prices changed. Review your selection.");
        }
        LocalDateTime expiresAt = now.plus(LOCK_DURATION);
        for (Seat seat : seats) {
            seat.lock(user, expiresAt, now);
        }
        seatRepository.saveAll(seats);

        log.info("Locked {} seats for matchId={}, userId={}, expiresAt={}", seats.size(), matchId, userId, expiresAt);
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
        log.info("Unlocked {} seats for matchId={}, userId={}", seats.size(), matchId, userId);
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
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is not open for booking");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Match kickoff has already passed");
        }
    }
}
