package com.backend.match.controller.match;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.match.dto.match.MatchResponse;
import com.backend.match.enums.MatchStatus;
import com.backend.match.service.match.MatchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;

    @GetMapping
    public ApiResponse<PagedResponse<MatchResponse>> getMatches(
            @RequestParam(required = false) String competition,
            @RequestParam(required = false) Integer competitionId,
            @RequestParam(required = false) Integer teamId,
            @RequestParam(required = false) MatchStatus status,
            @RequestParam(required = false) Integer season,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime to,
            @RequestParam(required = false) Boolean published,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) java.math.BigDecimal maxPrice,
            @RequestParam(defaultValue = "false") boolean availableOnly,
            @PageableDefault(size = 5) Pageable pageable,
            Authentication authentication) {
        return ApiResponse.of("Matches retrieved successfully",
                matchService.getMatches(competition, competitionId, teamId, status, season, from, to,
                        published, search, maxPrice, availableOnly, canManageMatches(authentication), pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<MatchResponse> getById(@PathVariable Integer id, Authentication authentication) {
        MatchResponse match = matchService.getById(id);
        if (!match.published() && !canManageMatches(authentication)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return ApiResponse.of("Match retrieved successfully", match);
    }

    private static boolean canManageMatches(Authentication a) {
        return a != null && a.getAuthorities().stream()
                .anyMatch(g -> "ROLE_ADMIN".equals(g.getAuthority()) || "ROLE_MANAGEMENT".equals(g.getAuthority()));
    }
}
