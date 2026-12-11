
package com.backend.zone.service;

import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.entity.Zone;
import com.backend.zone.mapper.ZoneMapper;
import com.backend.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final StadiumRepository stadiumRepository;

    // CREATE
    public ZoneResponse createZone(
            Integer stadiumId,
            ZoneRequest request
    ) {

        Stadium stadium = stadiumRepository.findById(stadiumId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Stadium not found"
                ));

        if (zoneRepository.findByStadiumIdAndName(
                stadiumId,
                request.name()
        ).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium"
            );
        }

        Zone zone = Zone.create(
                stadium,
                request.name(),
                request.rowCount(),
                request.seatsPerRow()
        );

        Zone savedZone = zoneRepository.save(zone);

        return ZoneMapper.toResponse(savedZone);
    }

    // GET ALL ZONES OF A STADIUM
    @Transactional(readOnly = true)
    public List<ZoneResponse> getZonesByStadium(Integer stadiumId) {

        if (!stadiumRepository.existsById(stadiumId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Stadium not found"
            );
        }

        return zoneRepository
                .findByStadiumIdOrderByNameAsc(stadiumId)
                .stream()
                .map(ZoneMapper::toResponse)
                .toList();
    }

    // GET ONE ZONE
    @Transactional(readOnly = true)
    public ZoneResponse getZoneById(Integer id) {

        Zone zone = findZone(id);

        return ZoneMapper.toResponse(zone);
    }

    // UPDATE
    public ZoneResponse updateZone(
            Integer id,
            ZoneRequest request
    ) {

        Zone zone = findZone(id);

        Integer stadiumId = zone.getStadium().getId();

        boolean duplicate = zoneRepository
                .existsByStadiumIdAndNameAndIdNot(
                        stadiumId,
                        request.name(),
                        id
                );

        if (duplicate) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium"
            );
        }

        zone.update(
                request.name(),
                request.rowCount(),
                request.seatsPerRow()
        );

        return ZoneMapper.toResponse(zone);
    }

    // DELETE
    public void deleteZone(Integer id) {

        Zone zone = findZone(id);

        zoneRepository.delete(zone);
    }

    private Zone findZone(Integer id) {

        return zoneRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Zone not found"
                ));
    }
}
