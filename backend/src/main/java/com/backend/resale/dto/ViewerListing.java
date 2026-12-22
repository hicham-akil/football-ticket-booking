package com.backend.resale.dto;

import com.backend.order.enums.PaymentStatus;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

import java.time.LocalDateTime;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ViewerListing(
        @JsonUnwrapped PublicListing listing,
        @JsonUnwrapped ListingActions actions,
        LocalDateTime reservedUntil,
        PaymentStatus paymentStatus
) {}
