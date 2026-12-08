package com.backend.match.service;

import com.backend.common.response.PagedResponse;
import com.backend.match.dto.MatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.repository.MatchRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MatchService {

    private final MatchRepository matchRepository;

    @Cacheable(
            cacheNames = "matches",
            key = "(#competitionCode != null && !#competitionCode.isBlank() ? #competitionCode.trim().toUpperCase() : 'ALL') + ':' + (#published != null ? #published : 'ALL') + ':page:' + #pageable.pageNumber + ':size:' + #pageable.pageSize + ':sort:' + #pageable.sort.toString()"
    )
    public PagedResponse<MatchResponse> getMatches(String competitionCode, Boolean published, Pageable pageable) {
        String code = (competitionCode != null && !competitionCode.isBlank())
                ? competitionCode.trim().toUpperCase()
                : null;

        Page<Match> matches;
        if (code != null && published != null) {
            matches = matchRepository.findByCompetitionCodeAndPublishedOrderByKickoffAtAsc(code, published, pageable);
        } else if (code != null) {
            matches = matchRepository.findByCompetitionCodeOrderByKickoffAtAsc(code, pageable);
        } else if (published != null) {
            matches = matchRepository.findByPublishedOrderByKickoffAtAsc(published, pageable);
        } else {
            matches = matchRepository.findAllByOrderByKickoffAtAsc(pageable);
        }

        return PagedResponse.from(matches.map(this::toResponse));
    }

    @Cacheable(cacheNames = "matches", key = "'id:' + #id")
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
