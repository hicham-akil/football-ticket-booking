package com.backend.order.service;

import lombok.RequiredArgsConstructor;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
@RequiredArgsConstructor
public class PaymentMode {
    private final Environment environment;

    public boolean sandboxEnabled() {
        String[] profiles = environment.getActiveProfiles();
        return profiles.length == 1 && ("sandbox".equals(profiles[0]) || "demo".equals(profiles[0]));
    }

    public void requireSandbox() {
        if (!sandboxEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Simulated payments are disabled in this environment");
        }
    }
}
