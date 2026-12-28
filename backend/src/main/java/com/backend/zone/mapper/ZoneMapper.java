package com.backend.zone.mapper;

import com.backend.zone.dto.ZoneResponse;
import com.backend.zone.entity.Zone;

public final class ZoneMapper {

    private ZoneMapper() {}

    public static ZoneResponse toResponse(Zone zone) {

        return new ZoneResponse(
                zone.getId(),
                zone.getStadium().getId(),
                zone.getName(),
                zone.getRowCount(),
                zone.getSeatsPerRow(),
                zone.getRowCount() * zone.getSeatsPerRow(), zone.getCategory()
        );
    }
}
