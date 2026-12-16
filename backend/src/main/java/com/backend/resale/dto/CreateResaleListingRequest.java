package com.backend.resale.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record CreateResaleListingRequest(
        @NotNull(message = "Ticket id is required")
        Integer ticketId,

        @NotNull(message = "Price is required")
        @DecimalMin(value = "0.01", message = "Resale price must be greater than 0")
        @Digits(integer = 8, fraction = 2, message = "Price: max 8 digits and 2 decimals")
        BigDecimal price
) {
}
