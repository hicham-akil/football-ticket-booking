package com.backend.auth.controller;

import com.backend.auth.service.PasswordRecovery;
import com.backend.auth.service.RecoveryEmail;
import com.backend.common.response.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class RecoveryController {
    private final PasswordRecovery recovery;
    private final java.util.Optional<RecoveryEmail> mail;

    public record Request(@NotBlank @Email @Size(max = 120) String email) {}
    public record Reset(@NotBlank @Pattern(regexp = "[a-f0-9]{32}", message = "Enter the code from your email.") String code,
                        @NotBlank @Size(min = 8, max = 72) String password) {}

    @PostMapping("/forgot-password")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<Void> request(@Valid @RequestBody Request body) {
        recovery.request(body.email(), mail.orElseThrow(() -> new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE, "Password recovery is temporarily unavailable.")));
        return ApiResponse.of("If the account exists, a code will be emailed to you.", null);
    }

    @PostMapping("/reset-password")
    public ApiResponse<Void> reset(@Valid @RequestBody Reset body) {
        recovery.reset(body.code(), body.password());
        return ApiResponse.of("Password updated. Sign in again.", null);
    }
}
