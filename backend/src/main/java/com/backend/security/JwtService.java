package com.backend.security;

import com.backend.security.jwt.JwtProperties;
import com.backend.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKey;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class JwtService {

    private static final String REVOKED_TOKEN_PREFIX = "jwt:revoked:";
    private static final String REFRESH_TOKEN_PREFIX = "jwt:refresh:";

    private final JwtProperties jwtProperties;
    private final Clock clock;
    private final StringRedisTemplate redisTemplate;
    private SecretKey signingKey;

    @PostConstruct
    void initSigningKey() {
        byte[] keyBytes = Decoders.BASE64.decode(jwtProperties.secret());
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(User user) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(jwtProperties.expiration());

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey)
                .compact();
    }

    public Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .clock(() -> Date.from(clock.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenValid(Claims claims, UserDetails userDetails) {
        return !isTokenRevoked(claims)
                && userDetails.getUsername().equals(claims.getSubject())
                && claims.getExpiration() != null
                && claims.getExpiration().toInstant().isAfter(clock.instant());
    }

    public void revokeToken(String token) {
        Claims claims = parseClaims(token);
        String jti = claims.getId();
        if (jti != null && claims.getExpiration() != null) {
            Duration ttl = Duration.between(clock.instant(), claims.getExpiration().toInstant());
            if (!ttl.isNegative() && !ttl.isZero()) {
                try {
                    redisTemplate.opsForValue().set(REVOKED_TOKEN_PREFIX + jti, "1", ttl);
                } catch (DataAccessException ex) {
                    log.warn("Could not store revoked token in Redis (jti={}): {}", jti, ex.getMessage());
                }
            }
        }
    }

    public boolean isTokenRevoked(Claims claims) {
        String jti = claims.getId();
        if (jti == null) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(redisTemplate.hasKey(REVOKED_TOKEN_PREFIX + jti));
        } catch (DataAccessException ex) {
            log.warn("Could not check token revocation in Redis (jti={}); failing open: {}", jti, ex.getMessage());
            return false;
        }
    }

    public String generateRefreshToken(User user) {
        String token = UUID.randomUUID().toString();
        try {
            redisTemplate.opsForValue().set(
                    REFRESH_TOKEN_PREFIX + token,
                    String.valueOf(user.getId()),
                    jwtProperties.refreshExpiration()
            );
            return token;
        } catch (DataAccessException ex) {
            log.warn("Could not store refresh token in Redis for userId={}: {}", user.getId(), ex.getMessage());
            return null;
        }
    }

    public Integer consumeRefreshToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
        String key = REFRESH_TOKEN_PREFIX + refreshToken.trim();
        String userIdRaw;
        try {
            userIdRaw = redisTemplate.opsForValue().getAndDelete(key);
        } catch (DataAccessException ex) {
            log.error("Redis unavailable while validating refresh token: {}", ex.getMessage());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Authentication service temporarily unavailable");
        }
        if (userIdRaw == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
        }
        try {
            return Integer.valueOf(userIdRaw);
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
    }

    public void revokeRefreshToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(REFRESH_TOKEN_PREFIX + refreshToken.trim());
        } catch (DataAccessException ex) {
            log.warn("Could not revoke refresh token in Redis: {}", ex.getMessage());
        }
    }
}
