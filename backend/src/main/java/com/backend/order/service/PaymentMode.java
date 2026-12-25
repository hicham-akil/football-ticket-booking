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

    public void requireSandbox() {
        String[] profiles = environment.getActiveProfiles();
        if (profiles.length != 1 || !("sandbox".equals(profiles[0]) || "demo".equals(profiles[0]))) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Simulated payments are disabled in this environment");
        }
    }
}
