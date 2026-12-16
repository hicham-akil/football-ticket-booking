
package com.backend.zone.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.zone.dto.ZoneRequest;
import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.service.ZoneService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ZoneController {

    private final ZoneService zoneService;

    @PostMapping("/stadiums/{stadiumId}/zones")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<ZoneResponse> createZone(
            @PathVariable Integer stadiumId,
            @Valid @RequestBody ZoneRequest request
    ) {
        return ApiResponse.of("Zone created successfully", zoneService.createZone(stadiumId, request));
    }

    @GetMapping("/zones")
    public ApiResponse<PagedResponse<ZoneResponse>> getZones(
            @RequestParam(required = false) Integer stadiumId,
            @RequestParam(required = false) String name,
            @PageableDefault(size = 5, sort = "name") Pageable pageable) {
        return ApiResponse.of("Zones retrieved successfully", zoneService.getZones(stadiumId, name, pageable));
    }

    @GetMapping("/stadiums/{stadiumId}/zones")
    public ApiResponse<PagedResponse<ZoneResponse>> getZonesByStadium(
            @PathVariable Integer stadiumId,
            @RequestParam(required = false) String name,
            @PageableDefault(size = 5, sort = "name") Pageable pageable) {
        return ApiResponse.of("Zones retrieved successfully", zoneService.getZonesByStadium(stadiumId, name, pageable));
    }

    @GetMapping("/zones/{id}")
    public ApiResponse<ZoneResponse> getZoneById(@PathVariable Integer id) {
        return ApiResponse.of("Zone retrieved successfully", zoneService.getZoneById(id));
    }

    @PutMapping("/zones/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<ZoneResponse> updateZone(
            @PathVariable Integer id,
            @Valid @RequestBody ZoneRequest request
    ) {
        return ApiResponse.of("Zone updated successfully", zoneService.updateZone(id, request));
    }

    @DeleteMapping("/zones/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public void deleteZone(@PathVariable Integer id) {
        zoneService.deleteZone(id);
    }
}
