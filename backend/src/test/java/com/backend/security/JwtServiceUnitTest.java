package com.backend.security;

import com.backend.security.jwt.JwtProperties;
import com.backend.user.entity.User;
import com.backend.user.enums.Role;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class JwtServiceUnitTest {

    private StringRedisTemplate redisTemplate;
    private JwtService jwtService;
    private User testUser;

    @BeforeEach
    void setUp() {
        redisTemplate = mock(StringRedisTemplate.class);
        String secret = Base64.getEncoder().encodeToString("01234567890123456789012345678901".getBytes());
        JwtProperties properties = new JwtProperties(secret, Duration.ofMinutes(15), Duration.ofDays(7));
        Clock clock = Clock.fixed(Instant.parse("2026-12-13T18:00:00Z"), ZoneOffset.UTC);
        jwtService = new JwtService(properties, clock, redisTemplate);
        jwtService.initSigningKey();
        testUser = User.create("John", "Doe", "john@example.com", null, "hash", Role.SUPPORTER);
    }

    @Test
    void revocationCheckReturns503WhenRedisIsUnavailable() {
        String token = jwtService.generateToken(testUser);
        Claims claims = jwtService.parseClaims(token);

        when(redisTemplate.hasKey(anyString())).thenThrow(new RedisConnectionFailureException("Redis down"));

        assertThatThrownBy(() -> jwtService.isTokenRevoked(claims))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void revokeTokenReturns503WhenRedisIsUnavailable() {
        String token = jwtService.generateToken(testUser);
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        org.mockito.Mockito.doThrow(new RedisConnectionFailureException("Redis down"))
                .when(valueOps).set(anyString(), anyString(), org.mockito.ArgumentMatchers.any(Duration.class));

        assertThatThrownBy(() -> jwtService.revokeToken(token))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void consumeRefreshTokenThrows503WhenRedisIsUnavailable() {
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.getAndDelete(anyString())).thenThrow(new RedisConnectionFailureException("Redis down"));

        assertThatThrownBy(() -> jwtService.consumeRefreshToken("some-refresh-token"))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }
}
