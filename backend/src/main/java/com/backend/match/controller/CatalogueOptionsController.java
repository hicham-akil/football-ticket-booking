package com.backend.match.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.NameOption;
import com.backend.common.response.PagedResponse;
import com.backend.competition.repository.CompetitionRepository;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.team.TeamRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDateTime;

@RestController
@RequiredArgsConstructor
public class CatalogueOptionsController {
    private final TeamRepository teams;
    private final CompetitionRepository competitions;
    private final MatchRepository matches;
    private final Clock clock;

    @GetMapping(value = "/api/teams", params = "view=options")
    public ApiResponse<PagedResponse<NameOption>> teams(@PageableDefault(size = 100) Pageable page) {
        return ApiResponse.of("Team options", PagedResponse.from(teams.findAllProjectedBy(byId(page))));
    }

    @GetMapping(value = "/api/competitions", params = "view=options")
    public ApiResponse<PagedResponse<NameOption>> competitions(@PageableDefault(size = 100) Pageable page) {
        return ApiResponse.of("Competition options", PagedResponse.from(competitions.findAllProjectedBy(byId(page))));
    }

    @GetMapping(value = "/api/matches", params = "view=options")
    public ApiResponse<PagedResponse<MatchRepository.MatchOption>> matches(@PageableDefault(size = 100) Pageable page) {
        var options = matches.findPublicOptions(LocalDateTime.now(clock),
                PageRequest.of(page.getPageNumber(), page.getPageSize()));
        return ApiResponse.of("Match options", PagedResponse.from(options));
    }

    private Pageable byId(Pageable page) {
        return PageRequest.of(page.getPageNumber(), page.getPageSize(), org.springframework.data.domain.Sort.by("id"));
    }
}
