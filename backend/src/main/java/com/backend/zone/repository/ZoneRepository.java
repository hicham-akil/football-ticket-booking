package com.backend.zone.repository;



import com.backend.zone.entity.Zone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ZoneRepository extends JpaRepository<Zone, Integer> {

    List<Zone> findByStadiumIdOrderByNameAsc(Integer stadiumId);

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
