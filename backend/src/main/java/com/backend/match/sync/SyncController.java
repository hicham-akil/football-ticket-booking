package com.backend.match.sync;

import com.backend.match.sync.dto.SyncReport;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/sync")
@RequiredArgsConstructor
public class SyncController {

    private final FootballDataSyncService syncService;

    @PostMapping("/football-data")
    @PreAuthorize("hasRole('ADMIN')")
    public SyncReport syncFootballData() {
        return syncService.syncAll();
    }
}
