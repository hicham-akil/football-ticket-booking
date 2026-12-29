package com.backend.seat.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.seat.dto.seat.SeatLockRequest;
import com.backend.seat.dto.seat.SeatLockResponse;
import com.backend.seat.dto.seat.SeatResponse;
import com.backend.seat.dto.zone.ZoneAvailabilityResponse;
import com.backend.seat.enums.SeatStatus;
import com.backend.seat.service.SeatService;
import com.backend.security.principal.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/matches/{matchId}")
@RequiredArgsConstructor
public class SeatController {

    private final SeatService seatService;

    @GetMapping("/seats/suggestions")
    public ApiResponse<java.util.List<SeatService.SuggestedSeat>> suggestions(
            @PathVariable int matchId, @RequestParam int zoneId, @RequestParam int count) {
        return ApiResponse.of("Consecutive seats", seatService.suggest(matchId, zoneId, count));
    }

    @GetMapping("/seats")
    public ApiResponse<PagedResponse<SeatResponse>> getSeats(
            @PathVariable Integer matchId,
            @RequestParam(required = false) Integer zoneId,
            @RequestParam(required = false) SeatStatus status,
            @PageableDefault(size = 5, sort = "id") Pageable pageable) {
        return ApiResponse.of("Seats retrieved successfully",
                seatService.getMatchSeats(matchId, zoneId, status, pageable));
    }

    @GetMapping("/zones")
    public ApiResponse<PagedResponse<ZoneAvailabilityResponse>> getZoneAvailability(
            @PathVariable Integer matchId,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("Zone availability retrieved successfully",
                seatService.getZoneAvailability(matchId, pageable));
    }

    @PostMapping("/seats/lock")
    public ApiResponse<SeatLockResponse> lockSeats(
            @PathVariable Integer matchId,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody SeatLockRequest request) {
        return ApiResponse.of("Seats locked successfully",
                seatService.lockSeats(matchId, user.id(), request));
    }

    @PostMapping("/seats/unlock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlockSeats(
            @PathVariable Integer matchId,
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody SeatLockRequest request) {
        seatService.unlockSeats(matchId, user.id(), request);
    }
}
