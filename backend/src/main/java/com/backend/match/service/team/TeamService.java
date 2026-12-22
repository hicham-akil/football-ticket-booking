package com.backend.match.service.team;

import com.backend.common.response.PagedResponse;
import com.backend.common.ListSort;
import com.backend.match.dto.team.TeamResponse;
import com.backend.match.dto.team.UpdateTeamStadiumRequest;
import com.backend.match.entity.Team;
import com.backend.match.mapper.TeamMapper;
import com.backend.match.repository.team.TeamRepository;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.repository.StadiumRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TeamService {

    private final TeamRepository teamRepository;
    private final StadiumRepository stadiumRepository;
    private final TeamMapper teamMapper;

    public PagedResponse<TeamResponse> getAll(String name, Integer stadiumId, Pageable pageable) {
        ListSort.validate(pageable, "id", "name", "apiId", "shortName", "tla", "crestUrl", "venueName", "stadium.id", "stadium.name", "createdAt", "updatedAt");
        String normalizedName = (name != null && !name.isBlank()) ? name.trim() : null;
        return PagedResponse.from(teamRepository
                .findByFilters(normalizedName, stadiumId, pageable)
                .map(teamMapper::toResponse));
    }

    public TeamResponse getById(Integer id) {
        return teamMapper.toResponse(findTeam(id));
    }

    @Transactional
    public TeamResponse assignStadium(Integer teamId, UpdateTeamStadiumRequest request) {
        Team team = findTeam(teamId);
        Stadium stadium = stadiumRepository.findById(request.stadiumId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stadium not found"));

        team.setStadium(stadium);
        Team updated = teamRepository.saveAndFlush(team);
        log.info("Team stadium updated: teamId={}, stadiumId={}", teamId, stadium.getId());
        return teamMapper.toResponse(updated);
    }

    private Team findTeam(Integer id) {
        return teamRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found"));
    }
}
