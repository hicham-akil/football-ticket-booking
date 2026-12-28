package com.backend.admin;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class KpiService {
    private final NamedParameterJdbcTemplate jdbc;

    public record MatchSales(int matchId, String homeTeamName, String awayTeamName,
                             long ticketsSold, BigDecimal revenue) {}

    public record Summary(BigDecimal revenue, long ticketsSold, long capacity, BigDecimal fillRate,
                          long cancellations, BigDecimal cancellationRate, long ticketsResold,
                          BigDecimal resaleVolume, BigDecimal resaleRate, List<MatchSales> topMatches) {}

    // Dates select fixtures by UTC kickoff. Aggregate each source independently so
    // a resale or a multi-seat order never multiplies primary sales.
    @Transactional(readOnly = true)
    public Summary summary(LocalDate from, LocalDate to) {
        var params = new MapSqlParameterSource();
        String range = " WHERE 1=1";
        if (from != null) {
            range += " AND m.kickoff_at >= :start";
            params.addValue("start", from.atStartOfDay());
        }
        if (to != null && to.isBefore(LocalDate.of(9999, 12, 31))) {
            range += " AND m.kickoff_at < :end";
            params.addValue("end", to.plusDays(1).atStartOfDay());
        }

        var orders = jdbc.queryForObject("""
                SELECT COUNT(*), COUNT(CASE WHEN o.status='CANCELLED' THEN 1 END),
                       COALESCE(SUM(CASE WHEN o.status='PAID' THEN o.total_amount ELSE 0 END), 0)
                FROM orders o JOIN matches m ON m.id=o.match_id
                """ + range, params, (rs, i) -> new Orders(rs.getLong(1), rs.getLong(2), rs.getBigDecimal(3)));
        var seats = jdbc.queryForObject("""
                SELECT COUNT(*), COUNT(CASE WHEN s.status='SOLD' THEN 1 END)
                FROM seats s JOIN matches m ON m.id=s.match_id
                """ + range, params, (rs, i) -> new Seats(rs.getLong(1), rs.getLong(2)));
        var resale = jdbc.queryForObject("""
                SELECT COUNT(*), COALESCE(SUM(r.price), 0), COUNT(DISTINCT r.ticket_id)
                FROM resale_listings r JOIN tickets t ON t.id=r.ticket_id
                JOIN seats s ON s.id=t.seat_id JOIN matches m ON m.id=s.match_id
                """ + range + " AND r.status='SOLD'", params,
                (rs, i) -> new Resale(rs.getLong(1), rs.getBigDecimal(2), rs.getLong(3)));
        var top = jdbc.query("""
                SELECT m.id, h.name, a.name, COUNT(*), SUM(t.original_price)
                FROM tickets t JOIN orders o ON o.id=t.order_id JOIN matches m ON m.id=o.match_id
                JOIN teams h ON h.id=m.home_team_id JOIN teams a ON a.id=m.away_team_id
                """ + range + """
                 AND o.status='PAID' AND t.status <> 'CANCELLED'
                GROUP BY m.id, h.name, a.name ORDER BY COUNT(*) DESC, m.id LIMIT 5
                """, params, (rs, i) -> new MatchSales(rs.getInt(1), rs.getString(2), rs.getString(3),
                rs.getLong(4), rs.getBigDecimal(5)));
        return new Summary(orders.revenue, seats.sold, seats.capacity, percent(seats.sold, seats.capacity),
                orders.cancelled, percent(orders.cancelled, orders.total), resale.count, resale.volume,
                percent(resale.distinctTickets, seats.sold), top);
    }

    private record Orders(long total, long cancelled, BigDecimal revenue) {}
    private record Seats(long capacity, long sold) {}
    private record Resale(long count, BigDecimal volume, long distinctTickets) {}

    private BigDecimal percent(long numerator, long denominator) {
        return denominator == 0 ? BigDecimal.ZERO : BigDecimal.valueOf(numerator).movePointRight(2)
                .divide(BigDecimal.valueOf(denominator), 2, RoundingMode.HALF_UP);
    }
}
