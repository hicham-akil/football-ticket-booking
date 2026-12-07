
package com.backend.comptition.controller;

import com.backend.comptition.dto.CompetitionRequest;
import com.backend.comptition.dto.CompetitionResponse;
import com.backend.comptition.service.CompetitionService;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/competitions")
public class CompetitionController {

    private final CompetitionService competitionService;

    public CompetitionController(CompetitionService competitionService) {
        this.competitionService = competitionService;
    }

    // CREATE
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CompetitionResponse create(
            @Valid @RequestBody CompetitionRequest request) {

        return competitionService.create(request);
    }

    // GET ALL
    @GetMapping
    public List<CompetitionResponse> getAll() {

        return competitionService.getAll();
    }

    // GET BY ID
    @GetMapping("/{id}")
    public CompetitionResponse getById(@PathVariable Integer id) {

        return competitionService.getById(id);
    }

    // UPDATE
    @PutMapping("/{id}")
    public CompetitionResponse update(
            @PathVariable Integer id,
            @Valid @RequestBody CompetitionRequest request) {

        return competitionService.update(id, request);
    }

    // DELETE
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Integer id) {

        competitionService.delete(id);
    }
}
