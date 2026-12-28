package com.backend.competition.controller;

import com.backend.common.response.ApiResponse;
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
import org.springframework.web.bind.annotation.RequestParam;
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
    public ApiResponse<CompetitionResponse> create(@Valid @RequestBody CompetitionRequest request) {
        return ApiResponse.of("Competition created successfully", competitionService.create(request));
    }

    @GetMapping
    public ApiResponse<PagedResponse<CompetitionResponse>> getAll(
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 5, sort = "id") Pageable pageable) {
        return ApiResponse.of("Competitions retrieved successfully",
                search == null || search.isBlank() ? competitionService.getAll(country, code, name, pageable)
                        : competitionService.getAll(country, code, name, search, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<CompetitionResponse> getById(@PathVariable Integer id) {
        return ApiResponse.of("Competition retrieved successfully", competitionService.getById(id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<CompetitionResponse> update(@PathVariable Integer id,
                                      @Valid @RequestBody CompetitionRequest request) {
        return ApiResponse.of("Competition updated successfully", competitionService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Integer id) {
        competitionService.delete(id);
    }
}