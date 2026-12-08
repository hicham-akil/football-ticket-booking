package com.backend.match.controller;

import com.backend.common.response.PagedResponse;
import com.backend.match.dto.MatchResponse;
import com.backend.match.service.MatchService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;

    @GetMapping
    public PagedResponse<MatchResponse> getMatches(
            @RequestParam(required = false) String competition,
            @RequestParam(required = false) Boolean published,
            @PageableDefault(size = 5) Pageable pageable) {
        return matchService.getMatches(competition, published, pageable);
    }

    @GetMapping("/{id}")
    public MatchResponse getById(@PathVariable Integer id) {
        return matchService.getById(id);
    }
}
