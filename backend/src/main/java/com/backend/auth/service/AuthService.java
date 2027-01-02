package com.backend.auth.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.backend.auth.dto.AuthResponse;
import com.backend.auth.dto.LoginRequest;
import com.backend.auth.dto.RefreshTokenRequest;
import com.backend.auth.dto.RegisterRequest;
import com.backend.security.JwtService;
import com.backend.user.enums.Role;
import com.backend.user.entity.User;
import com.backend.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }

        User user = User.create(
                request.firstName().trim(),
                request.lastName().trim(),
                email,
                normalizePhone(request.phone()),
                passwordEncoder.encode(request.password()),
                Role.SUPPORTER);
        userRepository.save(user);

        log.info("New supporter registered: id: {}", user.getId());
        return issueTokens(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);

        User user = userRepository.findByEmail(email)
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Invalid email or password"));

        return issueTokens(user);
    }

    @Transactional(readOnly = true)
    public AuthResponse refresh(RefreshTokenRequest request) {
        var session = jwtService.consumeRefreshToken(request.refreshToken());
        User user = userRepository.findById(session.userId())
                .filter(account -> account.getSessionVersion() == session.version())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        return issueTokens(user);
    }

    public void logout(String token, String refreshToken) {
        if (token != null && !token.isBlank()) {
            jwtService.revokeToken(token);
        }
        if (refreshToken != null && !refreshToken.isBlank()) {
            jwtService.revokeRefreshToken(refreshToken);
        }
        SecurityContextHolder.clearContext();
        log.info("User logged out");
    }

    private AuthResponse issueTokens(User user) {
        String accessToken = jwtService.generateToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);
        return new AuthResponse(user.getId(), user.getFirstName(), user.getLastName(),
                user.getEmail(), user.getRole(), accessToken, refreshToken);
    }

    private String normalizePhone(String phone) {
        if (phone == null) {
            return null;
        }
        String trimmed = phone.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}