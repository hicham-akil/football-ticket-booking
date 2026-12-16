package com.backend.match.dto.team;

import jakarta.validation.constraints.NotNull;

public record UpdateTeamStadiumRequest(
        @NotNull(message = "Stadium id is required")
        Integer stadiumId
) {
}
