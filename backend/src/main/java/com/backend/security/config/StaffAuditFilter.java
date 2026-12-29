package com.backend.security.config;

import com.backend.security.principal.AuthenticatedUser;
import com.backend.user.enums.Role;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;
import java.util.regex.Pattern;

@Slf4j
@RequiredArgsConstructor
final class StaffAuditFilter extends OncePerRequestFilter {
    private final JdbcTemplate jdbc;
    private static final Set<String> WRITES = Set.of("POST", "PUT", "PATCH", "DELETE");
    private static final Pattern TARGET = Pattern.compile(
            "/api/(admin|users|competitions|stadiums|zones|orders|tickets|resale)(/[a-z0-9-]+)*");

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (authentication == null || !(authentication.getPrincipal() instanceof AuthenticatedUser actor)
                || path.length() > 160 || !TARGET.matcher(path).matches()
                || (!WRITES.contains(request.getMethod()) && !path.matches("/api/(users|orders|tickets)/[0-9]+"))
                || (actor.role() == Role.SUPPORTER && !path.startsWith("/api/admin/"))) {
            chain.doFilter(request, response);
            return;
        }

        // Record the HTTP outcome separately so denied/rolled-back attempts survive.
        // Never capture credentials, query parameters, headers, QR data or bodies.
        int status = 500;
        try {
            chain.doFilter(request, response);
            status = response.getStatus();
        } finally {
            try {
                jdbc.update("INSERT INTO staff_audit(actor_id,actor_role,method,target,http_status) VALUES (?,?,?,?,?)",
                        actor.id(), actor.role().name(), request.getMethod(), path, status);
            } catch (org.springframework.dao.DataAccessException failure) {
                log.error("Audit unavailable actor={} method={} target={} status={}", actor.id(), request.getMethod(), path, status);
            }
        }
    }
}
