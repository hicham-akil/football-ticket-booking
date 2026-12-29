package com.backend.match.service.match;

import com.backend.match.dto.match.MatchResponse;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.match.PublishMatchResponse;
import com.backend.match.dto.match.UpdateMatchStatusRequest;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.order.repository.OrderRepository;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.transaction.support.TransactionTemplate;
import com.backend.match.mapper.MatchMapper;
import com.backend.match.repository.match.MatchRepository;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.repository.SeatRepository;
import com.backend.zone.entity.Zone;
import com.backend.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class MatchAdminService {

    private static final int SEAT_BATCH_SIZE = 1000;
    private static final String INSERT_SEAT =
            "INSERT INTO seats (match_id, zone_id, seat_row, seat_number, price) VALUES (?, ?, ?, ?, ?)";

    private final MatchRepository matchRepository;
    private final MatchMapper matchMapper;
    private final ZoneRepository zoneRepository;
    private final SeatRepository seatRepository;
    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;
    private final MatchPricing pricing;
    private final MatchLifecycle lifecycle;
    private final OrderRepository orders;
    private final TransactionTemplate transactions;

    // Older releases only changed matches.status. Reconcile unfinished cancellations
    // through the same locked transition, one fixture per transaction.
    @EventListener(ApplicationReadyEvent.class)
    public void reconcileCancelledMatches() {
        var ids = jdbcTemplate.queryForList("""
                SELECT m.id FROM matches m WHERE m.status = 'CANCELLED'
                  AND (EXISTS (SELECT 1 FROM orders o WHERE o.match_id=m.id AND o.status IN ('PAID','PENDING'))
                    OR EXISTS (SELECT 1 FROM seats s WHERE s.match_id=m.id AND s.status='LOCKED'))
                ORDER BY m.id
                """, Integer.class);
        for (Integer id : ids) {
            transactions.executeWithoutResult(tx -> matchRepository.findLockedById(id)
                    .filter(match -> match.getStatus() == MatchStatus.CANCELLED)
                    .ifPresent(match -> lifecycle.transition(match, MatchStatus.CANCELLED)));
        }
    }

    @Transactional
    @CacheEvict(cacheNames = "matches", allEntries = true)
    public PublishMatchResponse publish(Integer matchId, PublishMatchRequest request) {
        Match match = matchRepository.findLockedById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        if (!match.getStatus().allowsBooking()) {
            throw conflict("Only scheduled or timed matches can be published");
        }
        if (match.isPublished()) {
            throw conflict("Match is already published");
        }
        if (match.getStadium() == null) {
            throw conflict("Match has no stadium");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock).plusHours(3))) {
            throw conflict("Publication closes three hours before kickoff.");
        }
        if (seatRepository.existsByMatchId(matchId)) {
            throw conflict("Seats already exist for this match");
        }

        List<Zone> zones = zoneRepository.findByStadiumIdOrderByNameAsc(match.getStadium().getId());
        if (zones.isEmpty()) {
            throw conflict("The stadium has no zones");
        }

        Map<Integer, BigDecimal> prices = toPriceMap(request.zonePrices());
        checkPricesMatchZones(zones, prices);
        pricing.save(matchId, request, true);

        int totalSeats = 0;
        List<Object[]> batch = new ArrayList<>(SEAT_BATCH_SIZE);
        for (Zone zone : zones) {
            BigDecimal price = prices.get(zone.getId());
            for (int row = 1; row <= zone.getRowCount(); row++) {
                for (int number = 1; number <= zone.getSeatsPerRow(); number++) {
                    batch.add(new Object[]{matchId, zone.getId(), row, number, price});
                    totalSeats++;
                    if (batch.size() == SEAT_BATCH_SIZE) {
                        jdbcTemplate.batchUpdate(INSERT_SEAT, batch);
                        batch.clear();
                    }
                }
            }
        }
        if (!batch.isEmpty()) {
            jdbcTemplate.batchUpdate(INSERT_SEAT, batch);
        }

        if (request.maxTicketsPerUser() != null) {
            match.setMaxTicketsPerUser(request.maxTicketsPerUser());
        }
        match.setPublished(true);

        log.info("Match published: id: {}, seats: {}", matchId, totalSeats);
        return new PublishMatchResponse(matchId, totalSeats, match.getMaxTicketsPerUser());
    }

    @Transactional
    @CacheEvict(cacheNames = "matches", allEntries = true)
    public void unpublish(Integer matchId) {
        Match match = matchRepository.findLockedById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        if (!match.isPublished()) {
            throw conflict("Match is not published");
        }
        if (seatRepository.existsByMatchIdAndStatusNot(matchId, SeatStatus.AVAILABLE)) {
            throw conflict("Match cannot be unpublished because some seats are locked or sold");
        }

        if (orders.existsByMatchId(matchId)) {
            throw conflict("Cannot remove seats referenced by order history");
        }
        seatRepository.deleteByMatchId(matchId);
        match.setPublished(false);
        log.info("Match unpublished: id: {}", matchId);
    }

    @Transactional
    @CacheEvict(cacheNames = "matches", allEntries = true)
    public MatchResponse updateStatus(Integer matchId, UpdateMatchStatusRequest request) {
        Match match = matchRepository.findLockedById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        lifecycle.transition(match, request.status());
        Match updated = matchRepository.saveAndFlush(match);
        log.info("Match status updated: id={}, status={}", matchId, request.status());
        var now = LocalDateTime.now(clock);
        var inventory = seatRepository.inventory(List.of(matchId), now).stream().findFirst().orElse(null);
        return matchMapper.toResponse(updated, inventory, now, updated.getStadium() != null
                && zoneRepository.existsByStadiumId(updated.getStadium().getId()));
    }

    private Map<Integer, BigDecimal> toPriceMap(List<PublishMatchRequest.ZonePrice> zonePrices) {
        Map<Integer, BigDecimal> prices = new HashMap<>();
        for (PublishMatchRequest.ZonePrice zonePrice : zonePrices) {
            if (prices.put(zonePrice.zoneId(), zonePrice.price()) != null) {
                throw badRequest("Zone " + zonePrice.zoneId() + " has more than one price");
            }
        }
        return prices;
    }

    private void checkPricesMatchZones(List<Zone> zones, Map<Integer, BigDecimal> prices) {
        Set<Integer> stadiumZoneIds = new HashSet<>();
        for (Zone zone : zones) {
            stadiumZoneIds.add(zone.getId());
        }
        for (Integer zoneId : prices.keySet()) {
            if (!stadiumZoneIds.contains(zoneId)) {
                throw badRequest("Zone " + zoneId + " does not belong to this match's stadium");
            }
        }
        for (Zone zone : zones) {
            if (!prices.containsKey(zone.getId())) {
                throw badRequest("Missing price for zone " + zone.getName());
            }
        }
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}