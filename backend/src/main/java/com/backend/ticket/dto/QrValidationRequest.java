package com.backend.ticket.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record QrValidationRequest(
        @NotBlank(message = "QR token is required")
        @Size(max = 36, message = "Invalid QR token length")
        String qrToken,
        @NotNull @Positive Integer matchId
) {
}
