package com.backend.ticket.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.security.principal.AuthenticatedUser;
import com.backend.ticket.dto.QrValidationRequest;
import com.backend.ticket.dto.QrValidationResponse;
import com.backend.ticket.dto.TicketResponse;
import com.backend.ticket.enums.TicketStatus;
import com.backend.ticket.service.TicketService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;

    @GetMapping("/me")
    public ApiResponse<PagedResponse<TicketResponse>> getMyTickets(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) Integer matchId,
            @PageableDefault(size = 5) Pageable pageable) {
        return ApiResponse.of("Tickets retrieved successfully",
                ticketService.getMyTickets(user.id(), status, matchId, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<TicketResponse> getById(
            @PathVariable Integer id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ApiResponse.of("Ticket retrieved successfully", ticketService.getById(id, user));
    }

    @PostMapping("/validate-qr")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<QrValidationResponse> validateQr(@Valid @RequestBody QrValidationRequest request) {
        return ApiResponse.of("QR validation processed", ticketService.validateQr(request));
    }
}
