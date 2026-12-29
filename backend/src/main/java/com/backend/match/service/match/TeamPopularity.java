package com.backend.match.service.match;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class TeamPopularity {
    private final JdbcTemplate jdbc;
    private final PricingRules rules;
    private final MatchPricing pricing;
    private final Clock clock;

    public record Club(int id, String name, int rating) {}
    public record RatedClub(int id, String name, int rating, String crestUrl, List<String> leagues) {}
    public record Ratings(List<RatedClub> teams, Map<Integer, BigDecimal> factors) {}

    public Ratings list() {
        var clubs = jdbc.query("""
                WITH fixtures AS (
                    SELECT home_team_id team_id, season, competition_id FROM matches
                    UNION
                    SELECT away_team_id, season, competition_id FROM matches
                ), latest AS (
                    SELECT team_id, MAX(season) season FROM fixtures GROUP BY team_id
                ), membership AS (
                    SELECT f.team_id, GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR '|') leagues
                    FROM fixtures f JOIN latest l ON l.team_id=f.team_id AND l.season=f.season
                    JOIN competitions c ON c.id=f.competition_id GROUP BY f.team_id
                )
                SELECT t.id, t.name, t.crest_url, COALESCE(p.rating, ?) rating, m.leagues
                FROM teams t LEFT JOIN team_popularity p ON p.api_id=t.api_id
                LEFT JOIN membership m ON m.team_id=t.id
                ORDER BY t.name, t.id
                """, (rs, i) -> new RatedClub(rs.getInt("id"), rs.getString("name"), rs.getInt("rating"),
                rs.getString("crest_url"), rs.getString("leagues") == null ? List.of()
                        : List.of(rs.getString("leagues").split("[|]"))), rules.getDefaultRating());
        return new Ratings(clubs, rules.getFactors());
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    public Club update(int id, int previous, int rating) {
        var clubs = jdbc.query("""
                SELECT t.api_id, t.name, COALESCE(p.rating, ?) rating
                FROM teams t LEFT JOIN team_popularity p ON p.api_id=t.api_id WHERE t.id=? FOR UPDATE
                """, (rs, i) -> new Club(rs.getInt("api_id"), rs.getString("name"), rs.getInt("rating")),
                rules.getDefaultRating(), id);
        if (clubs.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found.");
        var club = clubs.getFirst();
        if (club.rating() != previous)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Rating changed. Refresh before saving.");
        if (rating != previous) {
            jdbc.update("INSERT INTO team_popularity(api_id,rating) VALUES (?,?) ON DUPLICATE KEY UPDATE rating=?",
                    club.id(), rating, rating);
            var matches = jdbc.queryForList("""
                    SELECT id FROM matches WHERE (home_team_id=? OR away_team_id=?)
                    AND kickoff_at > ? AND status IN ('TIMED','SCHEDULED') ORDER BY id
                    """, Integer.class, id, id, LocalDateTime.now(clock));
            matches.forEach(pricing::refresh);
        }
        return new Club(id, club.name(), rating);
    }
}
