
package com.backend.zone.controller;

import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.service.ZoneService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ZoneController {

    private final ZoneService zoneService;

    // CREATE ZONE
    @PostMapping("/stadiums/{stadiumId}/zones")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ResponseEntity<ZoneResponse> createZone(
            @PathVariable Integer stadiumId,
            @Valid @RequestBody ZoneRequest request
    ) {

        ZoneResponse response = zoneService.createZone(
                stadiumId,
                request
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // GET ALL ZONES OF A STADIUM
    @GetMapping("/stadiums/{stadiumId}/zones")
    public ResponseEntity<List<ZoneResponse>> getZonesByStadium(
            @PathVariable Integer stadiumId
    ) {

        return ResponseEntity.ok(
                zoneService.getZonesByStadium(stadiumId)
        );
    }

    // GET ONE ZONE
    @GetMapping("/zones/{id}")
    public ResponseEntity<ZoneResponse> getZoneById(
            @PathVariable Integer id
    ) {

        return ResponseEntity.ok(
                zoneService.getZoneById(id)
        );
    }

    // UPDATE ZONE
    @PutMapping("/zones/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ResponseEntity<ZoneResponse> updateZone(
            @PathVariable Integer id,
            @Valid @RequestBody ZoneRequest request
    ) {

        return ResponseEntity.ok(
                zoneService.updateZone(id, request)
        );
    }

    // DELETE ZONE
    @DeleteMapping("/zones/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ResponseEntity<Void> deleteZone(
            @PathVariable Integer id
    ) {

        zoneService.deleteZone(id);

        return ResponseEntity.noContent().build();
    }
}
