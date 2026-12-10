package com.backend.zone.service;

import com.backend.place.repository.SeatRepository;
import com.backend.stade.entity.Stadium;
import com.backend.stade.repository.StadiumRepository;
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
import java.util.Objects;

@Service
@RequiredArgsConstructor
@Transactional
public class ZoneService {

    private final ZoneRepository zoneRepository;
    private final StadiumRepository stadiumRepository;
    private final SeatRepository seatRepository;

    public ZoneResponse createZone(Integer stadiumId, ZoneRequest request) {
        Stadium stadium = stadiumRepository.findById(stadiumId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stadium not found"));

        if (zoneRepository.findByStadiumIdAndName(stadiumId, request.name()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium");
        }

        Zone zone = Zone.create(stadium, request.name(), request.rowCount(), request.seatsPerRow());
        return ZoneMapper.toResponse(zoneRepository.save(zone));
    }

    @Transactional(readOnly = true)
    public List<ZoneResponse> getZonesByStadium(Integer stadiumId) {
        if (!stadiumRepository.existsById(stadiumId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stadium not found");
        }
        return zoneRepository.findByStadiumIdOrderByNameAsc(stadiumId)
                .stream()
                .map(ZoneMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ZoneResponse getZoneById(Integer id) {
        return ZoneMapper.toResponse(findZone(id));
    }

    public ZoneResponse updateZone(Integer id, ZoneRequest request) {
        Zone zone = findZone(id);
        Integer stadiumId = zone.getStadium().getId();

        if (zoneRepository.existsByStadiumIdAndNameAndIdNot(stadiumId, request.name(), id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A zone with this name already exists in this stadium");
        }

        boolean resized = !Objects.equals(zone.getRowCount(), request.rowCount())
                || !Objects.equals(zone.getSeatsPerRow(), request.seatsPerRow());
        if (resized && seatRepository.existsByZoneId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Zone size cannot change: a published match already has seats in it");
        }

        zone.update(request.name(), request.rowCount(), request.seatsPerRow());
        return ZoneMapper.toResponse(zone);
    }

    public void deleteZone(Integer id) {
        Zone zone = findZone(id);

        if (seatRepository.existsByZoneId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Zone cannot be deleted: a published match already has seats in it");
        }

        zoneRepository.delete(zone);
    }

    private Zone findZone(Integer id) {
        return zoneRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Zone not found"));
    }
}