package com.backend.match.controller.team;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.match.dto.team.TeamResponse;
import com.backend.match.dto.team.UpdateTeamStadiumRequest;
import com.backend.match.service.team.TeamService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/teams")
@RequiredArgsConstructor
public class TeamController {

    private final TeamService teamService;

    @GetMapping
    public ApiResponse<PagedResponse<TeamResponse>> getAll(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) Integer stadiumId,
            @PageableDefault(size = 5, sort = "id") Pageable pageable) {
        return ApiResponse.of("Teams retrieved successfully", teamService.getAll(name, stadiumId, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<TeamResponse> getById(@PathVariable Integer id) {
        return ApiResponse.of("Team retrieved successfully", teamService.getById(id));
    }

    @PatchMapping("/{id}/stadium")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<TeamResponse> assignStadium(@PathVariable Integer id,
                                      @Valid @RequestBody UpdateTeamStadiumRequest request) {
        return ApiResponse.of("Team stadium assigned successfully", teamService.assignStadium(id, request));
    }
}
