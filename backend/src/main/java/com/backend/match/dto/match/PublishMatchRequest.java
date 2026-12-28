package com.backend.match.dto.match;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

public record PublishMatchRequest(

        @NotEmpty(message = "At least one zone price is required")
        List<@Valid @NotNull ZonePrice> zonePrices,

        // optional: when null the match keeps its current limit (4 by default)
        @Min(value = 1, message = "Max tickets per user must be at least 1")
        @Max(value = 10, message = "Max tickets per user must not exceed 10")
        Integer maxTicketsPerUser,
        String pricingRevision,
        List<@NotNull Integer> automaticZoneIds
) {
    public PublishMatchRequest(List<ZonePrice> zonePrices, Integer maxTicketsPerUser) {
        this(zonePrices, maxTicketsPerUser, null, null);
    }

    public record ZonePrice(

            @NotNull(message = "Zone id is required")
            Integer zoneId,

            @NotNull(message = "Price is required")
            @DecimalMin(value = "0.00", message = "Price cannot be negative")
            @Digits(integer = 8, fraction = 2, message = "Price: max 8 digits and 2 decimals")
            BigDecimal price
    ) {}
}