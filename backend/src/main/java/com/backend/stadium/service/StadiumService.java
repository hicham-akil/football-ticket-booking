package com.backend.stadium.service;

import com.backend.common.response.PagedResponse;
import com.backend.stadium.dto.StadiumRequest;
import com.backend.stadium.dto.StadiumResponse;
import com.backend.stadium.entity.Stadium;
import com.backend.stadium.mapper.StadiumMapper;
import com.backend.stadium.repository.StadiumRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StadiumService {

    private final StadiumRepository stadiumRepository;
    private final StadiumMapper stadiumMapper;

    public PagedResponse<StadiumResponse> getAll(String name, String city, String country, Pageable pageable) {
        for (var order : pageable.getSort()) {
            if (!java.util.Set.of("id", "name", "city", "country", "createdAt", "updatedAt")
                    .contains(order.getProperty())) {
                throw new com.backend.common.exception.InvalidFieldException("sort", "Unsupported stadium sort field");
            }
        }
        return PagedResponse.from(stadiumRepository
                .findByFilters(trimToNull(name), trimToNull(city), trimToNull(country), pageable)
                .map(stadiumMapper::toResponse));
    }

    public StadiumResponse getById(Integer id) {
        return stadiumMapper.toResponse(findStadium(id));
    }

    @Transactional
    public StadiumResponse create(StadiumRequest request) {
        String name = request.name().trim();
        String country = request.country().trim();
        String city = trimToNull(request.city());

        if (stadiumRepository.findByCountryAndName(country, name).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A stadium with this name already exists in this country");
        }

        Stadium saved = stadiumRepository.saveAndFlush(Stadium.create(name, city, country));
        log.info("Stadium created: id={}, name={}", saved.getId(), saved.getName());
        return stadiumMapper.toResponse(saved);
    }

    @Transactional
    public StadiumResponse update(Integer id, StadiumRequest request) {
        Stadium existing = findStadium(id);
        String name = request.name().trim();
        String country = request.country().trim();
        String city = trimToNull(request.city());

        stadiumRepository.findByCountryAndName(country, name)
                .filter(s -> !s.getId().equals(id))
                .ifPresent(s -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "A stadium with this name already exists in this country");
                });

        existing.setName(name);
        existing.setCity(city);
        existing.setCountry(country);

        Stadium updated = stadiumRepository.saveAndFlush(existing);
        log.info("Stadium updated: id={}, name={}", updated.getId(), updated.getName());
        return stadiumMapper.toResponse(updated);
    }

    @Transactional
    public void delete(Integer id) {
        Stadium existing = findStadium(id);
        try {
            stadiumRepository.delete(existing);
            stadiumRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Stadium cannot be deleted because it is referenced by zones, teams, or matches", ex);
        }
        log.info("Stadium deleted: id={}", id);
    }

    private Stadium findStadium(Integer id) {
        return stadiumRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stadium not found"));
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
