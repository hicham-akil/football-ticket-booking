package com.backend.resale.dto;

import com.fasterxml.jackson.annotation.JsonUnwrapped;

// Keep the existing /me contract for participants.
public record PersonalListing(
        @JsonUnwrapped ResaleListingResponse listing,
        @JsonUnwrapped ListingActions actions
) {}
