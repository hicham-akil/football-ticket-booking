package com.backend.auth.service;

import com.backend.common.exception.InvalidFieldException;
import com.backend.user.repository.UserRepository;
import com.backend.security.TokenKeys;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.data.redis.core.script.DefaultRedisScript;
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
        return "reset:code:" + TokenKeys.digest(code);
    }

    private static final DefaultRedisScript<Long> RELEASE = new DefaultRedisScript<>("""
            if redis.call('get', KEYS[1]) == ARGV[1] then
                return redis.call('del', KEYS[1])
            end
            return 0
            """, Long.class);

    @Async
    public void request(String email, RecoveryEmail delivery) {
        try {
            var user = users.findByEmail(email.trim().toLowerCase(Locale.ROOT)).orElse(null);
            if (user == null) return;
            var values = redis.opsForValue();
            String cooldown = "reset:cooldown:" + user.getId();
            byte[] bytes = new byte[16];
            random.nextBytes(bytes);
            String code = HexFormat.of().formatHex(bytes);
            String key = grantKey(code);
            if (!Boolean.TRUE.equals(values.setIfAbsent(cooldown, key, Duration.ofMinutes(1)))) return;
            try {
                values.set(key, user.getId() + ":" + user.getSessionVersion(), Duration.ofMinutes(15));
                delivery.send(user.getEmail(), code);
            } catch (RuntimeException failure) {
                redis.delete(key);
                redis.execute(RELEASE, java.util.List.of(cooldown), key);
                throw failure;
            }
        } catch (RuntimeException failure) {
            log.warn("Could not deliver password recovery email");
        }
    }

    @Transactional
    public void reset(String code, String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new InvalidFieldException("password", "Password must fit within 72 UTF-8 bytes.");
        String key = grantKey(code);
        String grant = redis.opsForValue().get(key);
        var invalid = new InvalidFieldException("code", "Invalid or expired code. Request a new one.");
        if (grant == null) throw invalid;
        String[] parts = grant.split(":");
        var user = users.findLockedById(Integer.valueOf(parts[0])).orElseThrow(() -> invalid);
        // The locked version makes concurrent submissions single-use, even if cleanup fails.
        if (user.getSessionVersion() != Integer.parseInt(parts[1])
                || !grant.equals(redis.opsForValue().get(key))) throw invalid;
        user.setPasswordHash(encoder.encode(password));
        user.invalidateSessions();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    redis.delete(key);
                } catch (RuntimeException failure) {
                    log.warn("Spent recovery grant will expire automatically");
                }
            }
        });
    }
}
