package com.backend.security;

import com.backend.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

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
                redisTemplate.opsForValue().set(REVOKED_TOKEN_PREFIX + jti, "1", ttl);
            }
        }
    }

    public boolean isTokenRevoked(Claims claims) {
        String jti = claims.getId();
        if (jti == null) {
            return false;
        }
        return Boolean.TRUE.equals(redisTemplate.hasKey(REVOKED_TOKEN_PREFIX + jti));
    }
}
