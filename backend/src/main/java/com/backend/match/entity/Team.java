package com.backend.match.entity;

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
@Table(name = "teams")
public class Team {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "api_id", nullable = false, unique = true)
    private Integer apiId;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(name = "short_name", length = 50)
    private String shortName;

    @Column(length = 5)
    private String tla;

    @Column(name = "crest_url", length = 255)
    private String crestUrl;

    @Column(name = "venue_name", length = 120)
    private String venueName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "stadium_id")
    private Stadium stadium;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public static Team create(Integer apiId, String name, String shortName, String tla,
                              String crestUrl, String venueName, Stadium stadium) {
        Team team = new Team();
        team.apiId = apiId;
        team.name = name;
        team.shortName = shortName;
        team.tla = tla;
        team.crestUrl = crestUrl;
        team.venueName = venueName;
        team.stadium = stadium;
        return team;
    }
}
