package com.backend.match.sync.controller;

import com.backend.common.response.ApiResponse;
import com.backend.match.sync.service.FootballDataSyncService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/sync")
@RequiredArgsConstructor
public class SyncController {

    private final FootballDataSyncService syncService;

    @PostMapping("/football-data")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Map<String, String>>> syncFootballData() {
        if (syncService.isSyncRunning()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Football-data sync is already running");
        }
        syncService.triggerSyncAsync();
        return ResponseEntity.accepted()
                .body(ApiResponse.of("Football-data sync started", Map.of("status", "ACCEPTED")));
    }
}
