package com.backend.match.service.match;

import com.backend.common.exception.InvalidFieldException;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.zone.entity.Zone.Category;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.*;

@Service
@Transactional
@RequiredArgsConstructor
public class MatchPricing {
    private final JdbcTemplate jdbc;
    private final PricingRules rules;
    private final Clock clock;

    public record Line(int zoneId, String name, Category category, BigDecimal automaticPrice,
                       BigDecimal price, boolean manual) {}
    public record Quote(String revision, boolean published, List<Line> zonePrices) {}

    private record Existing(int id, String name, Category category, BigDecimal calculated,
                            BigDecimal previous, BigDecimal manual, String revision) {}

    @Transactional(readOnly = true)
    public Quote preview(int id) {
        return calculate(id, null, false, false);
    }

    public void refresh(int id) {
        calculate(id, null, false, true);
    }

    public Quote save(int id, PublishMatchRequest request, boolean publishing) {
        return calculate(id, request, publishing, true);
    }

    private Quote calculate(int id, PublishMatchRequest request, boolean publishing, boolean persist) {
        record Fixture(Integer stadiumId, boolean published, LocalDateTime kickoff) {}
        var matches = jdbc.query("SELECT stadium_id, is_published, kickoff_at FROM matches WHERE id=?" + (persist ? " FOR UPDATE" : ""),
                (rs, row) -> new Fixture(rs.getObject(1, Integer.class), rs.getBoolean(2),
                        rs.getObject(3, LocalDateTime.class)), id);
        if (matches.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        var match = matches.getFirst();
        boolean published = match.published();
        if (publishing && published) throw conflict("This match is already published.");
        if (request != null && !match.kickoff().isAfter(LocalDateTime.now(clock)))
            throw conflict("Kickoff has already passed.");

        // Lock the layout in the same order used by bulk publication.
        if (persist) jdbc.queryForList("SELECT id FROM zones WHERE stadium_id=? ORDER BY id FOR UPDATE",
                Integer.class, match.stadiumId());
        var lines = jdbc.query("""
                SELECT z.id, z.name, z.category, m.stadium_id, c.code, h.api_id home, a.api_id away,
                       COALESCE(hp.rating, ?) home_rating, COALESCE(ap.rating, ?) away_rating,
                       p.automatic_price, p.manual_price, p.revision, d.sold, d.total
                FROM matches m JOIN competitions c ON c.id=m.competition_id
                JOIN teams h ON h.id=m.home_team_id JOIN teams a ON a.id=m.away_team_id
                LEFT JOIN team_popularity hp ON hp.api_id=h.api_id
                LEFT JOIN team_popularity ap ON ap.api_id=a.api_id
                JOIN zones z ON z.stadium_id=m.stadium_id
                LEFT JOIN match_zone_prices p ON p.match_id=m.id AND p.zone_id=z.id
                CROSS JOIN (SELECT COUNT(*) total, SUM(status='SOLD') sold FROM seats WHERE match_id=?) d
                WHERE m.id=? AND (m.is_published=0 OR EXISTS
                    (SELECT 1 FROM seats s WHERE s.match_id=m.id AND s.zone_id=z.id))
                ORDER BY z.id
                """, (rs, i) -> {
            Category category = Category.valueOf(rs.getString("category"));
            var auto = rules.calculate(rs.getString("code"), rs.getInt("home"), rs.getInt("away"),
                    rs.getInt("home_rating"), rs.getInt("away_rating"),
                    rs.getInt("stadium_id"), category, rs.getLong("sold"), rs.getLong("total"));
            return new Existing(rs.getInt("id"), rs.getString("name"), category, auto,
                    rs.getBigDecimal("automatic_price"), rs.getBigDecimal("manual_price"), rs.getString("revision"));
        }, rules.getDefaultRating(), rules.getDefaultRating(), id, id);
        if (lines.isEmpty()) {
            if (request != null) throw conflict("Assign a stadium and configure zones first.");
            return new Quote(null, published, List.of());
        }

        String stored = lines.getFirst().revision();
        boolean needsRefresh = stored == null || lines.stream().anyMatch(line ->
                !stored.equals(line.revision()) || !line.calculated().equals(line.previous()));
        // A draft or a changed automatic quote gets a stable preview token without a write.
        String revision = needsRefresh
                ? UUID.nameUUIDFromBytes((id + ":" + lines).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString()
                : stored;
        var prices = new HashMap<Integer, BigDecimal>();
        var automatic = new HashSet<Integer>();
        if (request != null) {
            if (request.pricingRevision() != null && request.automaticZoneIds() == null)
                throw new InvalidFieldException("automaticZoneIds", "Specify which zones use automatic pricing.");
            for (var item : request.zonePrices()) prices.put(item.zoneId(), item.price());
            if (request.automaticZoneIds() != null) automatic.addAll(request.automaticZoneIds());
            if (prices.size() != lines.size() || prices.size() != request.zonePrices().size()
                    || !prices.keySet().containsAll(automatic) || lines.stream().anyMatch(l -> !prices.containsKey(l.id())))
                throw new InvalidFieldException("zonePrices", "Review every current zone price.");
            if (request.pricingRevision() == null) {
                // Backwards-compatible manual publication, including shared templates.
                if (!publishing || !automatic.isEmpty() || lines.stream().anyMatch(l ->
                        l.manual() != null && l.manual().compareTo(prices.get(l.id())) != 0))
                    throw conflict("Saved overrides exist. Review this match individually or reset its prices first.");
            } else if (!request.pricingRevision().equals(revision)
                    || lines.stream().anyMatch(l -> automatic.contains(l.id()) && l.calculated().compareTo(prices.get(l.id())) != 0))
                throw conflict("Pricing changed. Refresh and review the prices again.");
        }

        var result = new ArrayList<Line>();
        boolean changed = needsRefresh;
        var repriced = new ArrayList<Object[]>();
        for (var line : lines) {
            BigDecimal manual = request == null ? line.manual() :
                    automatic.contains(line.id()) ? null : prices.get(line.id());
            changed |= manual == null ? line.manual() != null
                    : line.manual() == null || line.manual().compareTo(manual) != 0;
            var oldPrice = line.manual() == null ? line.previous() : line.manual();
            var effective = manual == null ? line.calculated() : manual;
            if (published && (oldPrice == null || oldPrice.compareTo(effective) != 0))
                repriced.add(new Object[]{effective, id, line.id(), effective});
            result.add(new Line(line.id(), line.name(), line.category(), line.calculated(),
                    manual == null ? line.calculated() : manual, manual != null));
        }
        if (persist && changed) {
            String next = UUID.randomUUID().toString();
            jdbc.batchUpdate("""
                    INSERT INTO match_zone_prices(match_id, zone_id, automatic_price, manual_price, revision)
                    VALUES (?,?,?,?,?) AS incoming ON DUPLICATE KEY UPDATE
                    automatic_price=incoming.automatic_price, manual_price=incoming.manual_price, revision=incoming.revision
                    """, result.stream().map(l -> new Object[]{id, l.zoneId(), l.automaticPrice(),
                    l.manual() ? l.price() : null, next}).toList());
            // Only the live offer changes. The hold and order snapshots are independent.
            if (!repriced.isEmpty()) jdbc.batchUpdate("""
                    UPDATE seats SET price=? WHERE match_id=? AND zone_id=? AND price<>?
                    """, repriced);
            revision = next;
        }
        return new Quote(revision, published, result);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
