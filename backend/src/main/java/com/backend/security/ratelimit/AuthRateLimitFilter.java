package com.backend.security.ratelimit;

import com.backend.security.handler.SecurityErrorResponseWriter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class AuthRateLimitFilter extends OncePerRequestFilter {

    private static final String RATE_LIMIT_PREFIX = "rate:auth:";
    private static final Set<String> PROTECTED_PATHS = Set.of(
            "/api/auth/login",
            "/api/auth/register",
            "/api/auth/forgot-password",
            "/api/auth/reset-password",
            "/api/auth/refresh"
    );

    private final StringRedisTemplate redisTemplate;
    private final RateLimitProperties properties;
    private final SecurityErrorResponseWriter errorWriter;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!Boolean.TRUE.equals(properties.enabled())) {
            return true;
        }
        if (!HttpMethod.POST.matches(request.getMethod())) {
            return true;
        }
        return !PROTECTED_PATHS.contains(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String key = RATE_LIMIT_PREFIX + request.getRequestURI() + ":" + resolveClientIp(request);
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                redisTemplate.expire(key, properties.window());
            }
            if (count != null && count > properties.maxRequests()) {
                Long ttlSeconds = redisTemplate.getExpire(key);
                long retryAfter = (ttlSeconds != null && ttlSeconds > 0)
                        ? ttlSeconds
                        : properties.window().toSeconds();
                response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfter));
                errorWriter.write(request, response, HttpStatus.TOO_MANY_REQUESTS,
                        "Too many authentication requests. Please try again later.");
                return;
            }
        } catch (DataAccessException ex) {
            log.warn("Authentication rate limiter unavailable");
            errorWriter.write(request, response, HttpStatus.SERVICE_UNAVAILABLE,
                    "Authentication service temporarily unavailable");
            return;
        }

        chain.doFilter(request, response);
    }

    private String resolveClientIp(HttpServletRequest request) {
        // Use the container-resolved address. Only a configured trusted proxy may override it.
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
