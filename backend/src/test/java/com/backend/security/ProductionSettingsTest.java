package com.backend.security;

import com.backend.security.config.ProductionSettings;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductionSettingsTest {
    @Test
    void requiresExplicitCredentialsHttpsAndNoSimulation() {
        var env = new MockEnvironment();
        assertThatThrownBy(() -> new ProductionSettings(env)).isInstanceOf(IllegalStateException.class);
        for (String key : java.util.List.of("DB_URL", "DB_USERNAME", "DB_PASSWORD", "REDIS_PASSWORD", "JWT_SECRET"))
            env.setProperty(key, "fixture");
        env.setProperty("CORS_ALLOWED_ORIGINS", "http://example.com");
        assertThatThrownBy(() -> new ProductionSettings(env)).hasMessageContaining("HTTPS");
        env.setProperty("CORS_ALLOWED_ORIGINS", "https://example.com");
        new ProductionSettings(env);
        env.setActiveProfiles("prod", "demo");
        assertThatThrownBy(() -> new ProductionSettings(env)).hasMessageContaining("simulation");
    }
}
