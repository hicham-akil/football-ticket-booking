package com.backend.match.service.team;

import com.backend.common.response.PagedResponse;
import com.backend.common.ListSort;
import com.backend.match.dto.team.TeamResponse;
import com.backend.match.entity.Team;
import com.backend.match.mapper.TeamMapper;
import com.backend.match.repository.team.TeamRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TeamService {

    private final TeamRepository teamRepository;
    private final TeamMapper teamMapper;

    public PagedResponse<TeamResponse> getAll(String name, Integer stadiumId, Pageable pageable) {
        ListSort.validate(pageable, "id", "name", "apiId", "shortName", "tla", "crestUrl", "venueName", "stadium.id", "stadium.name", "createdAt", "updatedAt");
        pageable = ListSort.stable(pageable);
        String normalizedName = (name != null && !name.isBlank()) ? name.trim() : null;
        return PagedResponse.from(teamRepository
                .findByFilters(normalizedName, stadiumId, pageable)
                .map(teamMapper::toResponse));
    }

    public TeamResponse getById(Integer id) {
        return teamMapper.toResponse(findTeam(id));
    }

    private Team findTeam(Integer id) {
        return teamRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Team not found"));
    }
}
