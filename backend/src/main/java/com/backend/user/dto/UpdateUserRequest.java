package com.backend.user.dto;

import com.backend.user.enums.Role;
import jakarta.validation.constraints.*;

public record UpdateUserRequest(
        @Size(max = 60)
        String lastName,

        @Size(max = 60)
        String firstName,

        @Email
        @Size(max = 120)
        String email,

        @Pattern(regexp = "^(\\+[1-9][0-9]{1,14})?$",
                message = "Phone must use international format, e.g. +212612345678")
        String phone,

        @Size(min = 8, max = 72)
        String password,

        Role role
) {
}
