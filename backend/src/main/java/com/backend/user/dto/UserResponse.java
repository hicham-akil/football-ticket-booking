package com.backend.user.dto;

import com.backend.user.enums.Role;
import java.time.LocalDateTime;

public record UserResponse(
        Integer id,
        String lastName,
        String firstName,
        String email,
        String phone,
        Role role,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) { }
