package com.backend.seat.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.dto.seat.SeatLockResponse;
import com.backend.seat.dto.seat.SeatResponse;
import com.backend.seat.dto.zone.ZoneAvailabilityResponse;
import com.backend.seat.entity.Seat;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.mapper.SeatMapper;
import com.backend.seat.repository.SeatRepository;
import com.backend.ticket.repository.TicketStore;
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
    private final com.backend.resale.repository.ResaleListingRepository resaleListings;
    private final MatchRepository matchRepository;
    private final UserRepository userRepository;
    private final TicketStore ticketStore;
    private final SeatMapper seatMapper;
    private final Clock clock;

    public PagedResponse<SeatResponse> getMatchSeats(Integer matchId,
                                                     Integer zoneId,
                                                     SeatStatus status,
                                                     Pageable pageable) {
        Match match = findPublishedBookableCheck(matchId, false);
        LocalDateTime now = LocalDateTime.now(clock);

        Page<Seat> page;
        if (zoneId != null && status != null) {
            page = seatRepository.findByMatchIdAndZoneIdAndStatus(match.getId(), zoneId, status, pageable);
        } else if (zoneId != null) {
            page = seatRepository.findByMatchIdAndZoneId(match.getId(), zoneId, pageable);
        } else if (status != null) {
            page = seatRepository.findByMatchIdAndStatus(match.getId(), status, pageable);
        } else {
            page = seatRepository.findByMatchId(match.getId(), pageable);
        }
        return PagedResponse.from(page.map(seat -> seatMapper.toResponse(seat, now)));
    }

    public PagedResponse<ZoneAvailabilityResponse> getZoneAvailability(Integer matchId, Pageable pageable) {
        findPublishedBookableCheck(matchId, false);
        LocalDateTime now = LocalDateTime.now(clock);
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

    @Transactional
    public SeatLockResponse lockSeats(Integer matchId, Integer userId, SeatLockRequest request) {
        User user = userRepository.findLockedById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Set<Integer> uniqueSeatIds = new LinkedHashSet<>(request.seatIds());
        List<Seat> seats = seatRepository.findByIdInAndMatchIdForUpdate(uniqueSeatIds, matchId);
        if (seats.size() != uniqueSeatIds.size()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "One or more seats do not belong to this match");
        }

        LocalDateTime now = LocalDateTime.now(clock);
        Match match = findPublishedBookableCheck(matchId, true);
        long activeTickets = ticketStore.countActiveTicketsByOwnerAndMatch(userId, matchId);
        long existingLocks = seatRepository.countActiveLocksByUserAndMatch(userId, matchId, now);
        long newLocksNeeded = seats.stream().filter(s -> !s.isLockedBy(userId, now)).count();
        long resaleHolds = resaleListings.activeReservations(userId, matchId, now);
        if (activeTickets + existingLocks + newLocksNeeded + resaleHolds > match.getMaxTicketsPerUser()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Exceeds maximum of " + match.getMaxTicketsPerUser() + " tickets/seats per user for this match");
        }

        for (Seat seat : seats) {
            if (!seat.isEffectivelyAvailable(now) && (seat.getPendingOrderId() != null || !seat.isLockedBy(userId, now))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Seat " + seat.getId() + " is not available");
            }
        }

        LocalDateTime expiresAt = now.plus(LOCK_DURATION);
        for (Seat seat : seats) {
            seat.lock(user, expiresAt);
        }
        seatRepository.saveAll(seats);

        log.info("Locked {} seats for matchId={}, userId={}, expiresAt={}", seats.size(), matchId, userId, expiresAt);
        List<SeatResponse> responses = seats.stream()
                .map(s -> seatMapper.toResponse(s, now))
                .toList();
        return new SeatLockResponse(matchId, expiresAt, responses);
    }

    @Transactional
    public void unlockSeats(Integer matchId, Integer userId, SeatLockRequest request) {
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

    private Match findPublishedBookableCheck(Integer matchId, boolean requireBookable) {
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        if (!match.isPublished()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        if (requireBookable) {
            if (match.getStatus() != MatchStatus.SCHEDULED && match.getStatus() != MatchStatus.TIMED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Match is not open for booking");
            }
            if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Match kickoff has already passed");
            }
        }
        return match;
    }
}
