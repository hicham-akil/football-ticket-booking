
package com.backend.zone.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ZoneRequest(

        @NotBlank(message = "Zone name is required")
        @Size(max = 40, message = "Zone name must not exceed 40 characters")
        String name,

        @NotNull(message = "Row count is required")
        @Min(value = 1, message = "Row count must be at least 1")
        Integer rowCount,

        @NotNull(message = "Seats per row is required")
        @Min(value = 1, message = "Seats per row must be at least 1")
        Integer seatsPerRow,
        com.backend.zone.entity.Zone.Category category
) {
    public ZoneRequest(String name, Integer rowCount, Integer seatsPerRow) {
        this(name, rowCount, seatsPerRow, null);
    }
}
