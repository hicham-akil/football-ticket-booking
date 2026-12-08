
package com.backend.competition.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CompetitionRequest(
        @NotBlank @Size(max = 10) String code,
        @NotBlank @Size(max = 80) String name,
        @NotBlank @Size(max = 60) String country) {
}
