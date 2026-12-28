
package com.backend.zone.service;

import com.backend.common.response.PagedResponse;
import com.backend.common.ListSort;
import com.backend.seat.repository.SeatRepository;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.entity.Zone;
import com.backend.zone.mapper.ZoneMapper;
import com.backend.zone.repository.ZoneRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;


@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final StadiumRepository stadiumRepository;
    private final SeatRepository seatRepository;

    // CREATE
    @Transactional
    public ZoneResponse createZone(
            Integer stadiumId,
            ZoneRequest request
    ) {
        String name = request.name().trim();

        Stadium stadium = stadiumRepository.findById(stadiumId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Stadium not found"
                ));

        if (zoneRepository.findByStadiumIdAndName(
                stadiumId,
                name
        ).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium"
            );
        }

        Zone zone = Zone.create(
                stadium,
                name,
                request.rowCount(),
                request.seatsPerRow()
        );

        zone.assignCategory(request.category());
        Zone savedZone = zoneRepository.save(zone);

        return ZoneMapper.toResponse(savedZone);
    }

    // GET ALL ZONES (OPTIONAL STADIUM & NAME FILTERS)
    public PagedResponse<ZoneResponse> getZones(Integer stadiumId, String name, Pageable pageable) {
        ListSort.validate(pageable, "id", "name", "rowCount", "seatsPerRow", "stadium.id", "stadium.name");
        pageable = ListSort.stable(pageable);
        String normalizedName = (name != null && !name.isBlank()) ? name.trim() : null;
        return PagedResponse.from(zoneRepository
                .findByFilters(stadiumId, normalizedName, pageable)
                .map(ZoneMapper::toResponse));
    }

    // GET ALL ZONES OF A STADIUM
    public PagedResponse<ZoneResponse> getZonesByStadium(Integer stadiumId, String name, Pageable pageable) {
        ListSort.validate(pageable, "id", "name", "rowCount", "seatsPerRow", "stadium.id", "stadium.name");
        pageable = ListSort.stable(pageable);

        if (!stadiumRepository.existsById(stadiumId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Stadium not found"
            );
        }

        String normalizedName = (name != null && !name.isBlank()) ? name.trim() : null;
        return PagedResponse.from(zoneRepository
                .findByFilters(stadiumId, normalizedName, pageable)
                .map(ZoneMapper::toResponse));
    }

    // GET ONE ZONE
    public ZoneResponse getZoneById(Integer id) {

        Zone zone = findZone(id);

        return ZoneMapper.toResponse(zone);
    }

    // UPDATE
    @Transactional
    public ZoneResponse updateZone(
            Integer id,
            ZoneRequest request
    ) {

        Zone zone = findZone(id);
        String name = request.name().trim();

        boolean dimensionsChanged = !zone.getRowCount().equals(request.rowCount())
                || !zone.getSeatsPerRow().equals(request.seatsPerRow());
        if (dimensionsChanged && seatRepository.existsByZoneId(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Zone dimensions cannot be changed once seats exist"
            );
        }

        Integer stadiumId = zone.getStadium().getId();

        boolean duplicate = zoneRepository
                .existsByStadiumIdAndNameAndIdNot(
                        stadiumId,
                        name,
                        id
                );

        if (duplicate) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium"
            );
        }

        zone.assignCategory(request.category());
        zone.update(
                name,
                request.rowCount(),
                request.seatsPerRow()
        );

        return ZoneMapper.toResponse(zone);
    }

    // DELETE
    @Transactional
    public void deleteZone(Integer id) {

        Zone zone = findZone(id);

        if (seatRepository.existsByZoneId(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Zone cannot be deleted once seats exist"
            );
        }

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
