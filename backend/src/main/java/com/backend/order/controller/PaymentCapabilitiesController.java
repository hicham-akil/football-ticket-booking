package com.backend.order.controller;

import com.backend.common.response.ApiResponse;
import com.backend.order.service.PaymentMode;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class PaymentCapabilitiesController {
    private final PaymentMode mode;

    public record Capabilities(boolean sandbox) {}

    @GetMapping("/api/payments/capabilities")
    public ApiResponse<Capabilities> capabilities() {
        return ApiResponse.of("Payment capabilities", new Capabilities(mode.sandboxEnabled()));
    }
}
