package com.backend.match.service.match;

import com.backend.common.response.PagedResponse;
import com.backend.match.dto.match.MatchResponse;
import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import com.backend.match.mapper.MatchMapper;
import com.backend.match.repository.match.MatchRepository;
import com.backend.match.repository.match.MatchSpecifications;
import com.backend.seat.repository.SeatRepository;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;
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
import java.util.Set;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MatchService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "id", "kickoffAt", "season", "matchday", "status", "published"
    );

    private final SeatRepository seatRepository;
    private final MatchRepository matchRepository;
    private final MatchMapper matchMapper;
    private final Clock clock;

    public PagedResponse<MatchResponse> getMatches(String competitionCode,
                                                   Integer competitionId,
                                                   Integer teamId,
                                                   MatchStatus status,
                                                   Integer season,
                                                   LocalDateTime from,
                                                   LocalDateTime to,
                                                   Boolean published,
                                                   String search,
                                                   boolean admin,
                                                   Pageable pageable) {
        var now = LocalDateTime.now(clock);
        Specification<Match> spec = admin
                ? MatchSpecifications.all()
                : MatchSpecifications.publicCatalog(now);

        if (search != null && !search.isBlank()) {
            spec = spec.and(MatchSpecifications.search(search.trim()));
        }
        if (admin && published != null) {
            spec = spec.and(MatchSpecifications.published(published));
        }
        if (competitionCode != null && !competitionCode.isBlank()) {
            spec = spec.and(MatchSpecifications.competitionCode(competitionCode.trim().toUpperCase()));
        }
        if (competitionId != null) {
            spec = spec.and(MatchSpecifications.competitionId(competitionId));
        }
        if (teamId != null) {
            spec = spec.and(MatchSpecifications.teamId(teamId));
        }
        if (status != null) {
            spec = spec.and(MatchSpecifications.status(status));
        }
        if (season != null) {
            spec = spec.and(MatchSpecifications.season(season));
        }
        if (from != null) {
            spec = spec.and(MatchSpecifications.kickoffFrom(from));
        }
        if (to != null) {
            spec = spec.and(MatchSpecifications.kickoffTo(to));
        }

        Sort sort = resolveSort(pageable.getSort());
        Pageable sorted = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort);

        var page = matchRepository.findAll(spec, sorted);
        var ids = page.stream().map(Match::getId).toList();
        var rows = ids.isEmpty() ? List.<SeatRepository.Inventory>of() : seatRepository.inventory(ids, now);
        var inventory = rows.stream().collect(Collectors.toMap(SeatRepository.Inventory::getMatchId, Function.identity()));
        return PagedResponse.from(page.map(match -> matchMapper.toResponse(match, inventory.get(match.getId()), now)));
    }

    private Sort resolveSort(Sort requestedSort) {
        if (requestedSort == null || requestedSort.isUnsorted()) {
            return Sort.by("kickoffAt", "id").ascending();
        }
        for (Sort.Order order : requestedSort) {
            if (!ALLOWED_SORT_FIELDS.contains(order.getProperty())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Unsupported sort field: " + order.getProperty());
            }
        }
        return requestedSort.getOrderFor("id") == null ? requestedSort.and(Sort.by("id")) : requestedSort;
    }

    public MatchResponse getById(Integer id) {
        Match match = matchRepository.findWithDetailsById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Match not found"));
        var now = LocalDateTime.now(clock);
        var inventory = seatRepository.inventory(List.of(id), now).stream().findFirst().orElse(null);
        return matchMapper.toResponse(match, inventory, now);
    }
}