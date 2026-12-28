package com.backend.zone.repository;



import com.backend.zone.entity.Zone;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ZoneRepository extends JpaRepository<Zone, Integer> {

    @Query("select distinct z.stadium.id from Zone z where z.stadium.id in :ids")
    java.util.Set<Integer> configuredStadiums(@Param("ids") List<Integer> ids);

    boolean existsByStadiumId(Integer stadiumId);

    List<Zone> findByStadiumIdOrderByNameAsc(Integer stadiumId);

    Page<Zone> findByStadiumIdOrderByNameAsc(Integer stadiumId, Pageable pageable);

    @Query("""
            SELECT z FROM Zone z
            WHERE (:stadiumId IS NULL OR z.stadium.id = :stadiumId)
              AND (:name IS NULL OR LOWER(z.name) LIKE LOWER(CONCAT('%', :name, '%')))
            """)
    Page<Zone> findByFilters(@Param("stadiumId") Integer stadiumId,
                             @Param("name") String name,
                             Pageable pageable);

    Optional<Zone> findByStadiumIdAndName(
            Integer stadiumId,
            String name
    );

    boolean existsByStadiumIdAndNameAndIdNot(
            Integer stadiumId,
            String name,
            Integer id
    );
}
