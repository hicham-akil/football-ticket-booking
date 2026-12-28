package com.backend.resale.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.order.dto.payment.PaymentRequest;
import com.backend.resale.dto.CreateResaleListingRequest;
import com.backend.resale.dto.PersonalListing;
import com.backend.resale.dto.PublicListing;
import com.backend.resale.dto.ViewerListing;
import com.backend.resale.dto.ResaleListingResponse;
import com.backend.resale.enums.ResaleListingStatus;
import com.backend.resale.service.ResaleService;
import com.backend.security.principal.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/resale")
@RequiredArgsConstructor
public class ResaleController {

    private final ResaleService resaleService;

    @GetMapping
    public ApiResponse<PagedResponse<PublicListing>> getActiveListings(
            @RequestParam(required = false) ResaleListingStatus status,
            @RequestParam(required = false) Integer matchId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("Resale listings retrieved successfully",
                resaleService.getActiveListings(status, matchId, minPrice, maxPrice, pageable));
    }

    @GetMapping("/viewer")
    public ApiResponse<PagedResponse<ViewerListing>> getViewerListings(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) ResaleListingStatus status,
            @RequestParam(required = false) Integer matchId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("Resale listings retrieved successfully",
                resaleService.getViewerListings(user, status, matchId, minPrice, maxPrice, pageable));
    }

    @GetMapping("/viewer/{id}")
    public ApiResponse<ViewerListing> getViewerListing(
            @PathVariable Integer id, @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Resale listing retrieved successfully", resaleService.getViewerListing(id, user));
    }

    @GetMapping("/purchases")
    public ApiResponse<PagedResponse<ViewerListing>> purchases(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("My resale purchases retrieved successfully", resaleService.purchases(user, pageable));
    }

    @GetMapping("/me")
    public ApiResponse<PagedResponse<PersonalListing>> getMyListings(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) ResaleListingStatus status,
            @RequestParam(required = false) Integer matchId,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("My resale listings retrieved successfully",
                resaleService.getMyListings(user, status, matchId, minPrice, maxPrice, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<PublicListing> getById(@PathVariable Integer id) {
        return ApiResponse.of("Resale listing retrieved successfully", resaleService.getById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ResaleListingResponse> createListing(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CreateResaleListingRequest request) {
        return ApiResponse.of("Resale listing created successfully",
                resaleService.createListing(user.id(), request));
    }

    @PostMapping("/{id}/withdraw")
    public ApiResponse<ResaleListingResponse> withdrawListing(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Resale listing withdrawn successfully",
                resaleService.withdrawListing(id, user));
    }

    @PostMapping("/{id}/reserve")
    public ApiResponse<ResaleListingResponse> reserveListing(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Resale listing reserved successfully",
                resaleService.reserveListing(id, user.id()));
    }

    @PostMapping("/{id}/pay")
    public ApiResponse<ResaleListingResponse> payListing(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody PaymentRequest request) {
        return ApiResponse.of("Resale payment processed",
                resaleService.payListing(id, user.id(), request));
    }
}
