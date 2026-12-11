package com.backend.stadium.entity;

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
@Table(
        name = "stadiums",
        uniqueConstraints = @UniqueConstraint(name = "uq_stadiums_country_name", columnNames = {"country", "name"})
)
public class Stadium {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 60)
    private String city;

    @Column(nullable = false, length = 60)
    private String country;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", insertable = false, updatable = false)
    private LocalDateTime updatedAt;

    public static Stadium create(String name, String city, String country) {
        Stadium stadium = new Stadium();
        stadium.name = name;
        stadium.city = city;
        stadium.country = country;
        return stadium;
    }
}
