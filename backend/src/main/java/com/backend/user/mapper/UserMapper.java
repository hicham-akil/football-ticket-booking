package com.backend.user.mapper;

import com.backend.user.dto.CreateUserRequest;
import com.backend.user.dto.UserResponse;
import com.backend.user.entity.User;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public User toEntity(CreateUserRequest request, String passwordHash) {
        String phone = request.phone() != null ? request.phone().trim() : null;
        return User.create(
                request.firstName().trim(),
                request.lastName().trim(),
                request.email().trim().toLowerCase(),
                phone != null && !phone.isEmpty() ? phone : null,
                passwordHash,
                request.role()
        );
    }

    public UserResponse toResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getLastName(),
                user.getFirstName(),
                user.getEmail(),
                user.getPhone(),
                user.getRole(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
