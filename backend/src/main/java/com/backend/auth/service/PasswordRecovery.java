package com.backend.auth.service;

import com.backend.common.exception.InvalidFieldException;
import com.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class PasswordRecovery {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final StringRedisTemplate redis;
    private final SecureRandom random = new SecureRandom();

    // Redis keys can appear in diagnostics. Never store the emailed secret itself.
    private static String grantKey(String code) {
        try {
            var digest = java.security.MessageDigest.getInstance("SHA-256");
            return "reset:code:" + HexFormat.of().formatHex(digest.digest(code.getBytes(StandardCharsets.US_ASCII)));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Async
    public void request(String email, RecoveryEmail delivery) {
        try {
            var user = users.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
            if (user == null) return;
            var values = redis.opsForValue();
            if (!Boolean.TRUE.equals(values.setIfAbsent("reset:cooldown:" + user.getId(), "1", Duration.ofMinutes(1)))) return;
            byte[] bytes = new byte[16];
            random.nextBytes(bytes);
            String code = HexFormat.of().formatHex(bytes);
            values.set(grantKey(code), user.getId() + ":" + user.getSessionVersion(), Duration.ofMinutes(15));
            delivery.send(user.getEmail(), code);
        } catch (RuntimeException failure) {
            log.warn("Could not deliver password recovery email");
        }
    }

    @Transactional
    public void reset(String code, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new InvalidFieldException("password", "Password must fit within 72 UTF-8 bytes.");
        String grant = redis.opsForValue().getAndDelete(grantKey(code));
        var invalid = new InvalidFieldException("code", "Invalid or expired code. Request a new one.");
        if (grant == null) throw invalid;
        String[] parts = grant.split(":");
        var user = users.findLockedById(Integer.valueOf(parts[0])).orElseThrow(() -> invalid);
        if (user.getSessionVersion() != Integer.parseInt(parts[1])) throw invalid;
        user.setPasswordHash(encoder.encode(password));
        user.invalidateSessions();
    }
}
