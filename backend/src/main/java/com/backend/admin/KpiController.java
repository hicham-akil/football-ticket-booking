package com.backend.admin;

import com.backend.common.exception.InvalidFieldException;
import com.backend.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequiredArgsConstructor
public class KpiController {
    private final KpiService service;

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/admin/kpi/summary")
    public ApiResponse<KpiService.Summary> summary(@RequestParam(required = false) LocalDate from,
                                                   @RequestParam(required = false) LocalDate to) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new InvalidFieldException("to", "End date must be on or after the start date");
        }
        return ApiResponse.of("Match performance summary", service.summary(from, to));
    }
}
