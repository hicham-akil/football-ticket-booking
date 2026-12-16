package com.backend.ticket.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record QrValidationRequest(
        @NotBlank(message = "QR token is required")
        @Size(max = 36, message = "Invalid QR token length")
        String qrToken
) {
}
