package com.backend.stadium.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record StadiumRequest(
        @NotBlank(message = "Stadium name is required")
        @Size(max = 100, message = "Stadium name must not exceed 100 characters")
        String name,

        @Size(max = 60, message = "City must not exceed 60 characters")
        String city,

        @NotBlank(message = "Country is required")
        @Size(max = 60, message = "Country must not exceed 60 characters")
        String country
) {
}
