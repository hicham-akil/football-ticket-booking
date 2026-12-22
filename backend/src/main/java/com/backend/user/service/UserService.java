package com.backend.user.service;

import com.backend.common.response.PagedResponse;
import com.backend.common.ListSort;
import com.backend.user.dto.CreateUserRequest;
import com.backend.user.dto.UpdateProfileRequest;
import com.backend.user.dto.UpdateUserRequest;
import com.backend.user.dto.UserResponse;
import com.backend.user.enums.Role;
import com.backend.user.entity.User;
import com.backend.user.mapper.UserMapper;
import com.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@RequiredArgsConstructor
@Service
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public UserResponse create(CreateUserRequest request) {
        String email = request.email().trim().toLowerCase();

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }

        String passwordHash = passwordEncoder.encode(request.password());
        User user = userMapper.toEntity(request, passwordHash);

        User saved;
        try {
            saved = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered", ex);
        }

        log.info("User created successfully: id: {}", saved.getId());
        return userMapper.toResponse(saved);
    }

    public PagedResponse<UserResponse> getAll(String name, Role role, Pageable pageable) {
        ListSort.validate(pageable, "id", "firstName", "lastName", "email", "phone", "role", "createdAt", "updatedAt");
        String normalizedName = (name != null && !name.isBlank()) ? name.trim() : null;
        return PagedResponse.from(userRepository.findByFilters(normalizedName, role, pageable)
                .map(userMapper::toResponse));
    }

    public UserResponse getById(Integer id) {
        return userMapper.toResponse(findUserById(id));
    }

    public UserResponse getByEmail(String email) {
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        return userMapper.toResponse(user);
    }

    @Transactional
    public UserResponse updateCurrentUser(String email, UpdateProfileRequest request) {
        User existing = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (request.firstName() != null) {
            existing.setFirstName(requireNonBlank(request.firstName(), "First name cannot be blank").trim());
        }
        if (request.lastName() != null) {
            existing.setLastName(requireNonBlank(request.lastName(), "Last name cannot be blank").trim());
        }
        if (request.phone() != null) {
            String trimmedPhone = request.phone().trim();
            existing.setPhone(trimmedPhone.isEmpty() ? null : trimmedPhone);
        }
        if (request.password() != null) {
            String password = requireNonBlank(request.password(), "Password cannot be blank");
            existing.setPasswordHash(passwordEncoder.encode(password));
        }

        User updated = userRepository.saveAndFlush(existing);
        log.info("User profile updated: id: {}", updated.getId());
        return userMapper.toResponse(updated);
    }

    @Transactional
    public UserResponse update(Integer id, UpdateUserRequest request) {
        User existing = findUserById(id);

        if (request.firstName() != null) {
            existing.setFirstName(requireNonBlank(request.firstName(), "First name cannot be blank").trim());
        }

        if (request.lastName() != null) {
            existing.setLastName(requireNonBlank(request.lastName(), "Last name cannot be blank").trim());
        }

        if (request.email() != null) {
            String email = requireNonBlank(request.email(), "Email cannot be blank").trim().toLowerCase();
            userRepository.findByEmail(email)
                    .filter(user -> !user.getId().equals(existing.getId()))
                    .ifPresent(user -> {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
                    });
            existing.setEmail(email);
        }

        if (request.phone() != null) {
            String trimmedPhone = request.phone().trim();
            existing.setPhone(trimmedPhone.isEmpty() ? null : trimmedPhone);
        }

        if (request.role() != null) {
            if (existing.getRole() == Role.ADMIN
                    && request.role() != Role.ADMIN
                    && userRepository.countByRole(Role.ADMIN) <= 1) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot demote the last remaining admin"
                );
            }
            existing.setRole(request.role());
        }

        if (request.password() != null) {
            String password = requireNonBlank(request.password(), "Password cannot be blank");
            existing.setPasswordHash(passwordEncoder.encode(password));
        }

        User updated;
        try {
            updated = userRepository.saveAndFlush(existing);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered", ex);
        }

        log.info("User updated successfully: id: {}", updated.getId());
        return userMapper.toResponse(updated);
    }

    @Transactional
    public void delete(Integer id) {
        User user = findUserById(id);

        if (user.getRole() == Role.ADMIN && userRepository.countByRole(Role.ADMIN) <= 1) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete the last remaining admin"
            );
        }

        try {
            userRepository.delete(user);
            userRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "User cannot be deleted because they have related records",
                    ex
            );
        }

        log.info("User deleted successfully: id: {}", id);
    }

    private User findUserById(Integer id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private String requireNonBlank(String value, String message) {
        if (value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
        return value;
    }
}
