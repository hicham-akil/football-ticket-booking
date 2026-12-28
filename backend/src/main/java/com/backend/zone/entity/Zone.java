package com.backend.zone.entity;


import com.backend.stadium.entity.Stadium;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Table(
        name = "zones",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uq_zones_stadium_name",
                        columnNames = {"stadium_id", "name"}
                )
        }
)
public class Zone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "stadium_id", nullable = false)
    private Stadium stadium;

    @Column(nullable = false, length = 40)
    private String name;

    @Column(name = "row_count", nullable = false)
    private Integer rowCount;

    @Column(name = "seats_per_row", nullable = false)
    private Integer seatsPerRow;

    public enum Category { STANDARD, PREMIUM, VIP }

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private Category category = Category.STANDARD;

    public void assignCategory(Category value) {
        if (value != null) category = value;
    }

    public static Zone create(
            Stadium stadium,
            String name,
            int rowCount,
            int seatsPerRow
    ) {
        Zone zone = new Zone();
        zone.stadium = stadium;
        zone.name = name;
        zone.rowCount = rowCount;
        zone.seatsPerRow = seatsPerRow;
        return zone;
    }

    public void update(
            String name,
            int rowCount,
            int seatsPerRow
    ) {
        this.name = name;
        this.rowCount = rowCount;
        this.seatsPerRow = seatsPerRow;
    }
}