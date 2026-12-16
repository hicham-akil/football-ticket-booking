package com.backend.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "First name is required")
        @Size(max = 60) String firstName,

        @NotBlank(message = "Last name is required")
        @Size(max = 60) String lastName,

        @NotBlank(message = "Email is required")
        @Email(message = "Invalid email format")
        @Size(max = 120) String email,

        @Pattern(regexp = "^(\\+[1-9][0-9]{1,14})?$",
                message = "Phone must use international format, e.g. +212612345678")
        String phone,

        @NotBlank(message = "Password is required")
        @Size(min = 8, max = 72, message = "Password must contain between 8 and 72 characters")
        String password) {
}