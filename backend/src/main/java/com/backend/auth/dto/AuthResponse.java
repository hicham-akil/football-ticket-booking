package com.backend.auth.dto;


import com.backend.user.enums.Role;

public record AuthResponse(
        Integer id,
        String firstName,
        String lastName,
        String email,
        Role role,
        String accessToken,
        String refreshToken
) {
}