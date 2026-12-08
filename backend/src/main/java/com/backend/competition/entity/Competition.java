package com.backend.competition.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(name = "competitions")
public class Competition {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, unique = true, length = 10)
    private String code;

    @Column(nullable = false, unique = true, length = 80)
    private String name;

    @Column(nullable = false, length = 60)
    private String country;

    public static Competition create(String code, String name, String country) {
        Competition competition = new Competition();
        competition.code = code;
        competition.name = name;
        competition.country = country;
        return competition;
    }
}