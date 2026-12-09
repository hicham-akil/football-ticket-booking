package com.backend.match.controller;

import com.backend.common.response.PagedResponse;
import com.backend.match.dto.MatchResponse;
import com.backend.match.service.MatchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;

    @GetMapping
    public PagedResponse<MatchResponse> getMatches(
            @RequestParam(required = false) String competition,
            @RequestParam(required = false) Boolean published,
            @PageableDefault(size = 5) Pageable pageable,
            Authentication authentication) {
        Boolean effective = isAdmin(authentication) ? published : Boolean.TRUE;
        return matchService.getMatches(competition, effective, pageable);
    }

    @GetMapping("/{id}")
    public MatchResponse getById(@PathVariable Integer id, Authentication authentication) {
        MatchResponse match = matchService.getById(id);
        if (!match.published() && !isAdmin(authentication)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found");
        }
        return match;
    }

    private static boolean isAdmin(Authentication a) {
        return a != null && a.getAuthorities().stream()
                .anyMatch(g -> "ROLE_ADMIN".equals(g.getAuthority()));
    }
}
