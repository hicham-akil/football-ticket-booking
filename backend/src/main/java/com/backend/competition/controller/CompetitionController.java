package com.backend.competition.controller;

import java.util.List;

import com.backend.common.response.PagedResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.backend.competition.dto.CompetitionRequest;
import com.backend.competition.dto.CompetitionResponse;
import com.backend.competition.service.CompetitionService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/competitions")
@RequiredArgsConstructor
public class CompetitionController {

    private final CompetitionService competitionService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public CompetitionResponse create(@Valid @RequestBody CompetitionRequest request) {
        return competitionService.create(request);
    }

    @GetMapping
    public PagedResponse<CompetitionResponse> getAll(@PageableDefault(size = 5) Pageable pageable) {
        return competitionService.getAll(pageable);
    }

    @GetMapping("/{id}")
    public CompetitionResponse getById(@PathVariable Integer id) {
        return competitionService.getById(id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public CompetitionResponse update(@PathVariable Integer id,
                                      @Valid @RequestBody CompetitionRequest request) {
        return competitionService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Integer id) {
        competitionService.delete(id);
    }
}