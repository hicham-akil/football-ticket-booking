package com.backend.match.entity;

import com.backend.competition.entity.Competition;
import com.backend.match.enums.MatchStatus;
import com.backend.stadium.entity.Stadium;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "matches")
public class Match {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "api_id", nullable = false, unique = true)
    private Integer apiId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "competition_id", nullable = false)
    private Competition competition;

    @Column(nullable = false)
    private Integer season;

    private Integer matchday;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "home_team_id", nullable = false)
    private Team homeTeam;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "away_team_id", nullable = false)
    private Team awayTeam;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "stadium_id")
    private Stadium stadium;

    @Column(name = "kickoff_at", nullable = false)
    private LocalDateTime kickoffAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MatchStatus status = MatchStatus.SCHEDULED;

    @Column(name = "api_last_updated")
    private LocalDateTime apiLastUpdated;

    @Column(name = "is_published", nullable = false)
    private boolean published = false;

    @Column(name = "sales_paused", nullable = false)
    private boolean salesPaused;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "max_tickets_per_user", nullable = false)
    private int maxTicketsPerUser = 4;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public static Match create(Integer apiId, Competition competition, Integer season, Integer matchday,
                               Team homeTeam, Team awayTeam, Stadium stadium,
                               LocalDateTime kickoffAt, MatchStatus status, LocalDateTime apiLastUpdated) {
        Match match = new Match();
        match.apiId = apiId;
        match.competition = competition;
        match.season = season;
        match.matchday = matchday;
        match.homeTeam = homeTeam;
        match.awayTeam = awayTeam;
        match.stadium = stadium;
        match.kickoffAt = kickoffAt;
        match.status = status != null ? status : MatchStatus.SCHEDULED;
        match.apiLastUpdated = apiLastUpdated;
        match.published = false;
        return match;
    }
}
