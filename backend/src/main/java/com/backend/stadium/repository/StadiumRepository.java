package com.backend.stadium.repository;

import com.backend.stadium.entity.Stadium;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface StadiumRepository extends JpaRepository<Stadium, Integer> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT s FROM Stadium s
            WHERE NOT EXISTS (SELECT z.id FROM Zone z WHERE z.stadium = s)
            ORDER BY s.id
            """)
    java.util.List<Stadium> lockUnconfiguredStadiums();

    Optional<Stadium> findByCountryAndName(String country, String name);

    @Query("""
            SELECT s FROM Stadium s
            WHERE (:name IS NULL OR LOWER(s.name) LIKE LOWER(CONCAT('%', :name, '%')))
              AND (:city IS NULL OR LOWER(s.city) LIKE LOWER(CONCAT('%', :city, '%')))
              AND (:country IS NULL OR LOWER(s.country) LIKE LOWER(CONCAT('%', :country, '%')))
              AND (:search IS NULL
                   OR LOCATE(LOWER(:search), LOWER(s.name)) > 0
                   OR LOCATE(LOWER(:search), LOWER(s.city)) > 0
                   OR LOCATE(LOWER(:search), LOWER(s.country)) > 0)
            """)
    Page<Stadium> findByFilters(@Param("name") String name,
                                @Param("city") String city,
                                @Param("country") String country,
                                @Param("search") String search,
                                Pageable pageable);
}
