package com.backend.match.controller.match;

import com.backend.common.response.ApiResponse;
import com.backend.match.dto.match.MatchResponse;
import com.backend.match.dto.match.PublishMatchRequest;
import com.backend.match.dto.match.PublishMatchResponse;
import com.backend.match.dto.match.UpdateMatchStatusRequest;
import com.backend.match.service.match.MatchAdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/matches")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class MatchAdminController {

    private final MatchAdminService matchAdminService;

    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    @PostMapping("/{id}/publish")
    public ApiResponse<PublishMatchResponse> publish(@PathVariable Integer id,
                                        @Valid @RequestBody PublishMatchRequest request) {
        return ApiResponse.of("Match published successfully", matchAdminService.publish(id, request));
    }

    @PostMapping("/{id}/unpublish")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unpublish(@PathVariable Integer id) {
        matchAdminService.unpublish(id);
    }

    public record SalesDecision(@jakarta.validation.constraints.NotNull Boolean paused) {}

    @PatchMapping("/{id}/sales")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sales(@PathVariable Integer id, @Valid @RequestBody SalesDecision decision) {
        matchAdminService.pauseSales(id, decision.paused());
    }

    @PatchMapping("/{id}/status")
    public ApiResponse<MatchResponse> updateStatus(@PathVariable Integer id,
                                      @Valid @RequestBody UpdateMatchStatusRequest request) {
        return ApiResponse.of("Match status updated successfully", matchAdminService.updateStatus(id, request));
    }
}