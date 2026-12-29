package com.backend.security.config;

import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.net.URI;

@Component
@Profile({"prod", "production"})
public class ProductionSettings {
    public ProductionSettings(Environment env) {
        if (env.matchesProfiles("sandbox", "demo") || !env.getProperty("app.security.rate-limit.enabled", Boolean.class, true))
            throw new IllegalStateException("Production requires authentication limits and excludes simulation profiles.");
        for (String key : java.util.List.of("DB_URL", "DB_USERNAME", "DB_PASSWORD", "REDIS_PASSWORD", "JWT_SECRET", "CORS_ALLOWED_ORIGINS")) {
            String value = env.getProperty(key, "");
            if (value.isBlank() || value.equals("backend_pass") || value.equals("root"))
                throw new IllegalStateException("Set a dedicated production value for " + key);
        }
        if (!java.util.Set.of("none", "native").contains(env.getProperty("server.forward-headers-strategy", "none"))
                || env.getProperty("server.tomcat.remoteip.internal-proxies", "localhost").isBlank())
            throw new IllegalStateException("Configure an explicit trusted proxy for forwarding.");
        for (String origin : env.getRequiredProperty("CORS_ALLOWED_ORIGINS").split(",", -1)) {
            URI uri = URI.create(origin.trim());
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || !uri.getPath().isEmpty() || uri.getQuery() != null || uri.getFragment() != null)
                throw new IllegalStateException("Use explicit HTTPS origins in production.");
        }
    }
}
