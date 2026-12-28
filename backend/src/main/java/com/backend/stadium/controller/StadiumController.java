package com.backend.stadium.controller;

import com.backend.common.response.ApiResponse;
import com.backend.common.response.PagedResponse;
import com.backend.stadium.dto.StadiumRequest;
import com.backend.stadium.dto.StadiumResponse;
import com.backend.stadium.service.StadiumService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/stadiums")
@RequiredArgsConstructor
public class StadiumController {

    private final StadiumService stadiumService;

    @GetMapping
    public ApiResponse<PagedResponse<StadiumResponse>> getAll(
            @RequestParam(required = false) String name,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) String country,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 5, sort = "id") Pageable pageable) {
        return ApiResponse.of("Stadiums retrieved successfully", stadiumService.getAll(name, city, country, search, pageable));
    }

    @GetMapping("/{id}")
    public ApiResponse<StadiumResponse> getById(@PathVariable Integer id) {
        return ApiResponse.of("Stadium retrieved successfully", stadiumService.getById(id));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<StadiumResponse> create(@Valid @RequestBody StadiumRequest request) {
        return ApiResponse.of("Stadium created successfully", stadiumService.create(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public ApiResponse<StadiumResponse> update(@PathVariable Integer id,
                                  @Valid @RequestBody StadiumRequest request) {
        return ApiResponse.of("Stadium updated successfully", stadiumService.update(id, request));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGEMENT')")
    public void delete(@PathVariable Integer id) {
        stadiumService.delete(id);
    }
}
