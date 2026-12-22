package com.backend.resale.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ListingActions(
        @JsonProperty("isSeller") boolean isSeller,
        @JsonProperty("isBuyer") boolean isBuyer,
        boolean canReserve,
        boolean canPay,
        boolean canWithdraw
) {}
