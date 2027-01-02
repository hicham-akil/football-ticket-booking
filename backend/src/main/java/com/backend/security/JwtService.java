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
import com.backend.security.principal.AuthenticatedUser;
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
                .claim("version", user.getSessionVersion())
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
        Integer version = claims.get("version", Integer.class);
        return userDetails instanceof AuthenticatedUser principal
                && principal.id().equals(claims.get("userId", Integer.class))
                && principal.sessionVersion() == (version == null ? 0 : version)
                && !isTokenRevoked(claims)
                && userDetails.getUsername().equals(claims.getSubject())
                && claims.getExpiration() != null
                && claims.getExpiration().toInstant().isAfter(clock.instant());
    }

    private static ResponseStatusException unavailable() {
        log.warn("Authentication session store unavailable");
        return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Authentication service temporarily unavailable");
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
                    throw unavailable();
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
            throw unavailable();
        }
    }

    public String generateRefreshToken(User user) {
        String token = UUID.randomUUID().toString();
        try {
            redisTemplate.opsForValue().set(
                    refreshKey(token),
                    user.getId() + ":" + user.getSessionVersion(),
                    jwtProperties.refreshExpiration()
            );
            return token;
        } catch (DataAccessException ex) {
            throw unavailable();
        }
    }

    private static String refreshKey(String token) {
        return "jwt:refresh-digest:" + TokenKeys.digest(token.trim());
    }

    public record Session(Integer userId, int version) {}

    public Session consumeRefreshToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
        String key = refreshKey(refreshToken);
        String userIdRaw;
        try {
            userIdRaw = redisTemplate.opsForValue().getAndDelete(key);
            // Rotate legacy UUID credentials on their first use during rolling upgrades.
            if (userIdRaw == null && refreshToken.trim().length() == 36) {
                userIdRaw = redisTemplate.opsForValue().getAndDelete(REFRESH_TOKEN_PREFIX + refreshToken.trim());
            }
        } catch (DataAccessException ex) {
            log.warn("Redis unavailable while validating refresh token");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Authentication service temporarily unavailable");
        }
        if (userIdRaw == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token");
        }
        try {
            // Sessions issued before versioning belong to version zero.
            String[] fields = userIdRaw.split(":", 2);
            return new Session(Integer.valueOf(fields[0]), fields.length == 1 ? 0 : Integer.parseInt(fields[1]));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }
    }

    public void revokeRefreshToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        try {
            redisTemplate.delete(refreshKey(refreshToken));
            if (refreshToken.trim().length() == 36)
                redisTemplate.delete(REFRESH_TOKEN_PREFIX + refreshToken.trim());
        } catch (DataAccessException ex) {
            throw unavailable();
        }
    }
}
