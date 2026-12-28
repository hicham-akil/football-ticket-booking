package com.backend.competition.service;

import com.backend.common.response.PagedResponse;
import com.backend.common.ListSort;
import com.backend.competition.dto.CompetitionRequest;
import com.backend.competition.dto.CompetitionResponse;
import com.backend.competition.entity.Competition;
import com.backend.competition.mapper.CompetitionMapper;
import com.backend.competition.repository.CompetitionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CompetitionService {

    private final CompetitionRepository competitionRepository;
    private final CompetitionMapper competitionMapper;

    @Transactional
    @CacheEvict(cacheNames = "competitions", allEntries = true)
    public CompetitionResponse create(CompetitionRequest request) {
        String name = request.name().trim();
        String code = request.code().trim().toUpperCase();

        if (competitionRepository.findByName(name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Competition name already exists");
        }

        if (competitionRepository.findByCode(code).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Competition code already exists");
        }

        Competition saved = competitionRepository.save(competitionMapper.toEntity(request));

        log.info("Competition created: id: {}, code: {}", saved.getId(), saved.getCode());
        return competitionMapper.toResponse(saved);
    }

    @Cacheable(
            cacheNames = "competitions",
            key = "'page:' + #pageable.pageNumber + ':size:' + #pageable.pageSize + ':sort:' + #pageable.sort.toString() + ':country:' + (#country ?: '') + ':code:' + (#code ?: '') + ':name:' + (#name ?: '')"
    )
    public PagedResponse<CompetitionResponse> getAll(String country, String code, String name, Pageable pageable) {
        return getAll(country, code, name, null, pageable);
    }

    public PagedResponse<CompetitionResponse> getAll(String country, String code, String name, String search, Pageable pageable) {
        ListSort.validate(pageable, "id", "code", "name", "country");
        pageable = ListSort.stable(pageable);
        String normalizedCountry = (country != null && !country.isBlank()) ? country.trim() : null;
        String normalizedCode = (code != null && !code.isBlank()) ? code.trim().toUpperCase() : null;
        return PagedResponse.from(competitionRepository
                .findByFilters(normalizedCountry, normalizedCode, name == null || name.isBlank() ? null : name.trim(),
                        search == null || search.isBlank() ? null : search.trim(), pageable)
                .map(competitionMapper::toResponse));
    }

    @Cacheable(cacheNames = "competitions", key = "'id:' + #id")
    public CompetitionResponse getById(Integer id) {
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Competition not found"));
        return competitionMapper.toResponse(competition);
    }

    @Transactional
    @CacheEvict(cacheNames = "competitions", allEntries = true)
    public CompetitionResponse update(Integer id, CompetitionRequest request) {
        Competition existing = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Competition not found"));

        String name = request.name().trim();
        String code = request.code().trim().toUpperCase();

        competitionRepository.findByName(name)
                .filter(comp -> !comp.getId().equals(id))
                .ifPresent(comp -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Competition name already exists");
                });

        competitionRepository.findByCode(code)
                .filter(comp -> !comp.getId().equals(id))
                .ifPresent(comp -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Competition code already exists");
                });

        competitionMapper.updateEntity(existing, request);
        Competition updated = competitionRepository.save(existing);
        log.info("Competition updated: id: {}, code: {}", updated.getId(), updated.getCode());
        return competitionMapper.toResponse(updated);
    }

    @Transactional
    @CacheEvict(cacheNames = "competitions", allEntries = true)
    public void delete(Integer id) {
        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Competition not found"));
        competitionRepository.delete(competition);
        log.info("Competition deleted: id: {}", id);
    }
}
