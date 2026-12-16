package com.backend.order.dto.payment;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PaymentRequest(
        @NotBlank(message = "Payment reference is required")
        @Size(max = 40, message = "Payment reference must not exceed 40 characters")
        String paymentReference,

        boolean accepted
) {
    public PaymentRequest(String paymentReference) {
        this(paymentReference, true);
    }
}
