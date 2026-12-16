package com.backend.match.dto.match;

import com.backend.match.enums.MatchStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateMatchStatusRequest(
        @NotNull(message = "Match status is required")
        MatchStatus status
) {
}
