package com.backend.order.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.order.dto.order.CreateOrderRequest;
import com.backend.order.dto.order.OrderResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.order.enums.OrderStatus;
import com.backend.order.enums.PaymentStatus;
import com.backend.order.service.OrderService;
import com.backend.security.principal.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;
    private final com.backend.seat.service.SeatService seats;

    @GetMapping("/holds")
    public ApiResponse<java.util.List<com.backend.seat.dto.seat.SeatLockResponse>> holds(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Your active seat holds", seats.recoverable(user.id()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<OrderResponse> createOrder(
            @AuthenticationPrincipal AuthenticatedUser user,
            @org.springframework.web.bind.annotation.RequestHeader(value = "Idempotency-Key", required = false) String key,
            @Valid @RequestBody CreateOrderRequest request) {
        return ApiResponse.of("Order created successfully", orderService.createOrder(user.id(), request, key));
    }

    @GetMapping
    public ApiResponse<PagedResponse<OrderResponse>> getMyOrders(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) OrderStatus status,
            @RequestParam(required = false) PaymentStatus paymentStatus,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("Orders retrieved successfully",
                orderService.getMyOrders(user.id(), status, paymentStatus, pageable));
    }

    @GetMapping("/by-request")
    public ApiResponse<OrderResponse> byRequest(@AuthenticationPrincipal AuthenticatedUser user,
                                                @RequestHeader("Idempotency-Key") String key) {
        return ApiResponse.of("Order retrieved successfully", orderService.byRequest(user.id(), key));
    }

    @GetMapping("/{id}")
    public ApiResponse<OrderResponse> getById(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Order retrieved successfully", orderService.getById(id, user));
    }

    @PostMapping("/{id}/pay")
    public ApiResponse<OrderResponse> pay(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody PaymentRequest request) {
        return ApiResponse.of("Order payment processed", orderService.pay(id, user, request));
    }

    @PostMapping("/{id}/cancel")
    public ApiResponse<OrderResponse> cancel(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Order cancelled successfully", orderService.cancel(id, user));
    }
}
