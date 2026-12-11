package com.backend.match.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.dto.MatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.repository.MatchRepository;
import com.backend.match.repository.MatchSpecifications;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MatchService {

    private final MatchRepository matchRepository;
    private final Clock clock;

    public PagedResponse<MatchResponse> getMatches(String competitionCode, Boolean published,
                                                   boolean admin, Pageable pageable) {
        Specification<Match> spec = admin
                ? MatchSpecifications.all()
                : MatchSpecifications.publicCatalog(LocalDateTime.now(clock));

        if (admin && published != null) {
            spec = spec.and(MatchSpecifications.published(published));
        }
        if (competitionCode != null && !competitionCode.isBlank()) {
            spec = spec.and(MatchSpecifications.competitionCode(competitionCode.trim().toUpperCase()));
        }

        Pageable sorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(),
                Sort.by("kickoffAt").ascending());

        return PagedResponse.from(matchRepository.findAll(spec, sorted).map(this::toResponse));
    }

    public MatchResponse getById(Integer id) {
        Match match = matchRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        return toResponse(match);
    }

    private MatchResponse toResponse(Match match) {
        return new MatchResponse(
                match.getId(),
                match.getCompetition().getCode(),
                match.getCompetition().getName(),
                match.getSeason(),
                match.getMatchday(),
                match.getHomeTeam().getName(),
                match.getHomeTeam().getShortName(),
                match.getHomeTeam().getCrestUrl(),
                match.getAwayTeam().getName(),
                match.getAwayTeam().getShortName(),
                match.getAwayTeam().getCrestUrl(),
                match.getStadium() != null ? match.getStadium().getName() : null,
                match.getStadium() != null ? match.getStadium().getCity() : null,
                match.getStadium() != null ? match.getStadium().getCountry() : null,
                match.getKickoffAt(),
                match.getStatus(),
                match.isPublished()
        );
    }
}