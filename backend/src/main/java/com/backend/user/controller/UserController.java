package com.backend.user.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.user.dto.CreateUserRequest;
import com.backend.user.dto.UpdateProfileRequest;
import com.backend.user.dto.UpdateUserRequest;
import com.backend.user.dto.UserResponse;
import com.backend.user.enums.Role;
import com.backend.user.service.UserService;
import jakarta.validation.Valid;
import com.backend.security.principal.AuthenticatedUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {
    private final UserService userService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<UserResponse> create(
            @Valid @RequestBody CreateUserRequest request) {
        return ApiResponse.of("User created successfully", userService.create(request));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<PagedResponse<UserResponse>> getAll(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 5, sort = "id") Pageable pageable) {
        return ApiResponse.of("Users retrieved successfully", userService.getAll(name, role, search, pageable));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> getCurrentUser(Authentication authentication) {
        return ApiResponse.of("Current user retrieved successfully", userService.getByEmail(authentication.getName()));
    }

    @PatchMapping("/me")
    public ApiResponse<UserResponse> updateCurrentUser(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ApiResponse.of("Profile updated successfully", userService.updateCurrentUser(authentication.getName(), request));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<UserResponse> getById(@PathVariable Integer id) {
        return ApiResponse.of("User retrieved successfully", userService.getById(id));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<UserResponse> update(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable Integer id,
            @Valid @RequestBody UpdateUserRequest request) {
        return ApiResponse.of("User updated successfully", userService.update(id, request, actor.id()));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Integer id, @AuthenticationPrincipal AuthenticatedUser actor) {
        userService.delete(id, actor.id());
    }
}
