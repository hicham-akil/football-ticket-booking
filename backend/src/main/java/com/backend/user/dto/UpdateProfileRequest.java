package com.backend.user.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @Size(max = 60)
        String lastName,

        @Size(max = 60)
        String firstName,

        @Pattern(regexp = "^(\\+[1-9][0-9]{1,14})?$",
                message = "Phone must use international format, e.g. +212612345678")
        String phone,

        @Size(min = 8, max = 72)
        String password,

        @Size(max = 72) String currentPassword
) {
}
