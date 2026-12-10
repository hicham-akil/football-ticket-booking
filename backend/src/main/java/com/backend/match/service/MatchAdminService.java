package com.backend.match.service;

import com.backend.match.dto.PublishMatchRequest;
import com.backend.match.dto.PublishMatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.repository.MatchRepository;
import com.backend.place.repository.SeatRepository;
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

    private static final String INSERT_SEAT =
            "INSERT INTO seats (match_id, zone_id, seat_row, seat_number, price) VALUES (?, ?, ?, ?, ?)";

    private final MatchRepository matchRepository;
    private final ZoneRepository zoneRepository;
    private final SeatRepository seatRepository;
    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;

    // If two admins publish the same match at once, the second insert hits
    // uq_seats_position -> DataIntegrityViolationException -> 409, and its transaction rolls back.
    @Transactional
    @CacheEvict(cacheNames = "matches", allEntries = true)
    public PublishMatchResponse publish(Integer matchId, PublishMatchRequest request) {
        Match match = matchRepository.findById(matchId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));

        if (match.isPublished()) {
            throw conflict("Match is already published");
        }
        if (match.getStadium() == null) {
            throw conflict("Match has no stadium");
        }
        if (!match.getKickoffAt().isAfter(LocalDateTime.now(clock))) {
            throw conflict("Kickoff has already passed");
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

        List<Object[]> seats = new ArrayList<>();
        for (Zone zone : zones) {
            BigDecimal price = prices.get(zone.getId());
            for (int row = 1; row <= zone.getRowCount(); row++) {
                for (int number = 1; number <= zone.getSeatsPerRow(); number++) {
                    seats.add(new Object[]{matchId, zone.getId(), row, number, price});
                }
            }
        }
        jdbcTemplate.batchUpdate(INSERT_SEAT, seats);

        if (request.maxTicketsPerUser() != null) {
            match.setMaxTicketsPerUser(request.maxTicketsPerUser());
        }
        match.setPublished(true);

        log.info("Match published: id: {}, seats: {}", matchId, seats.size());
        return new PublishMatchResponse(matchId, seats.size(), match.getMaxTicketsPerUser());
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