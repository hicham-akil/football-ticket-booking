package com.backend.match.service.match;

import com.backend.common.exception.InvalidFieldException;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.match.PublishMatchRequest.ZonePrice;
import com.backend.match.dto.match.PublishMatchResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.match.repository.match.MatchRepository;
import com.backend.zone.repository.ZoneRepository;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional
public class PricingService {
    private final JdbcTemplate jdbc;
    private final MatchRepository matches;
    private final ZoneRepository zones;
    private final MatchAdminService publication;

    public record Selection(@NotNull Integer matchId, @NotNull Integer stadiumId,
                            @NotNull LocalDateTime kickoffAt, @NotBlank String revision) {}
    public record Line(Integer zoneId, String name, int rows, int seatsPerRow, BigDecimal price) {}
    public record Template(String revision, Integer maxTicketsPerUser, List<Line> zonePrices) {}

    private void lockStadium(int id) {
        if (jdbc.queryForList("SELECT id FROM stadiums WHERE id=? FOR UPDATE", Integer.class, id).isEmpty())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stadium not found");
        jdbc.queryForList("SELECT id FROM zones WHERE stadium_id=? ORDER BY id FOR UPDATE", Integer.class, id);
    }

    private List<Line> layout(int id, List<ZonePrice> prices) {
        Map<Integer, BigDecimal> byZone = new HashMap<>();
        for (var price : prices) byZone.put(price.zoneId(), price.price());
        var current = zones.findByStadiumIdOrderByNameAsc(id);
        if (current.isEmpty() || current.size() != prices.size() || byZone.size() != current.size()
                || current.stream().anyMatch(z -> !byZone.containsKey(z.getId())))
            throw new InvalidFieldException("zonePrices", "Review the prices for every current stadium zone.");
        return current.stream().map(z -> new Line(z.getId(), z.getName(), z.getRowCount(),
                z.getSeatsPerRow(), byZone.get(z.getId()))).toList();
    }

    public Template save(int id, PublishMatchRequest request) {
        lockStadium(id);
        var lines = layout(id, request.zonePrices());
        String revision = UUID.randomUUID().toString();
        jdbc.update("DELETE FROM stadium_pricing WHERE stadium_id=?", id);
        jdbc.batchUpdate("""
                INSERT INTO stadium_pricing
                (stadium_id, revision, ticket_limit, zone_id, zone_name, row_count, seats_per_row, price)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, lines.stream().map(l -> new Object[]{id, revision, request.maxTicketsPerUser(),
                l.zoneId(), l.name(), l.rows(), l.seatsPerRow(), l.price()}).toList());
        return new Template(revision, request.maxTicketsPerUser(), lines);
    }

    @Transactional(readOnly = true)
    public Template get(int id) {
        var saved = jdbc.query("""
                SELECT * FROM stadium_pricing WHERE stadium_id=? ORDER BY zone_name
                """, (rs, i) -> new Saved(rs.getString("revision"), rs.getObject("ticket_limit", Integer.class),
                new Line(rs.getInt("zone_id"), rs.getString("zone_name"), rs.getInt("row_count"),
                        rs.getInt("seats_per_row"), rs.getBigDecimal("price"))), id);
        if (saved.isEmpty()) return null;
        var lines = saved.stream().map(Saved::line).toList();
        if (!lines.equals(layout(id, prices(lines))))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Stadium zones changed. Save a new template.");
        return new Template(saved.getFirst().revision(), saved.getFirst().cap(), lines);
    }

    private record Saved(String revision, Integer cap, Line line) {}

    private List<ZonePrice> prices(List<Line> lines) {
        return lines.stream().map(l -> new ZonePrice(l.zoneId(), l.price())).toList();
    }

    public List<PublishMatchResponse> publish(List<Selection> selection) {
        if (selection.stream().map(Selection::matchId).distinct().count() != selection.size())
            throw new InvalidFieldException("matches", "Select each match only once.");
        // Lock in a consistent order before reading any template snapshots.
        var ordered = selection.stream().sorted(Comparator.comparing(Selection::matchId)).toList();
        for (var item : ordered) {
            if (jdbc.queryForList("SELECT id FROM matches WHERE id=? FOR UPDATE", Integer.class,
                    item.matchId()).isEmpty())
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        selection.stream().map(Selection::stadiumId).distinct().sorted().forEach(this::lockStadium);
        Map<Integer, Template> templates = new HashMap<>();
        List<PublishMatchResponse> results = new ArrayList<>();
        for (var item : ordered) {
            var match = matches.findById(item.matchId()).orElseThrow();
            var template = templates.computeIfAbsent(item.stadiumId(), this::get);
            if (template == null || !template.revision().equals(item.revision())
                    || match.getStadium() == null || !item.stadiumId().equals(match.getStadium().getId())
                    || !item.kickoffAt().equals(match.getKickoffAt())
                    || (match.getStatus() != MatchStatus.SCHEDULED && match.getStatus() != MatchStatus.TIMED))
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Match " + item.matchId() + " or its pricing changed. Review the selection again.");
            results.add(publication.publish(item.matchId(),
                    new PublishMatchRequest(prices(template.zonePrices()), template.maxTicketsPerUser())));
        }
        return results;
    }
}
