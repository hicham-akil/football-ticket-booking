package com.backend.match.controller;

import com.backend.match.dto.PublishMatchRequest;
import com.backend.match.dto.PublishMatchResponse;
import com.backend.match.service.MatchAdminService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/matches")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class MatchAdminController {

    private final MatchAdminService matchAdminService;

    @PostMapping("/{id}/publish")
    public PublishMatchResponse publish(@PathVariable Integer id,
                                        @Valid @RequestBody PublishMatchRequest request) {
        return matchAdminService.publish(id, request);
    }
}