package com.backend.entities;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "competitions")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Competition {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(nullable = false, length = 10)
    private String code;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 60)
    private String country;

    public Competition(String code, String name, String country) {
        this.code = code;
        this.name = name;
        this.country = country;
    }
}
