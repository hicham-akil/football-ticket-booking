
package com.backend.comptition.service;

import com.backend.comptition.dto.CompetitionRequest;
import com.backend.comptition.dto.CompetitionResponse;
import com.backend.comptition.entity.Competition;

import com.backend.comptition.repositorie.CompetitionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class CompetitionService {

    private final CompetitionRepository competitionRepository;

    public CompetitionService(CompetitionRepository competitionRepository) {
        this.competitionRepository = competitionRepository;
    }

    // CREATE
    public CompetitionResponse create(CompetitionRequest request) {

        String name = request.getName();
        String code = request.getCode().trim().toUpperCase();

        if (competitionRepository.findByName(name).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Competition name already exists"
            );
        }

        if (competitionRepository.findByCode(code).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Competition code already exists"
            );
        }

        Competition competition = new Competition();

        competition.setName(name);
        competition.setCode(code);
        competition.setCountry(request.getCountry());

        Competition saved = competitionRepository.save(competition);

        return toResponse(saved);
    }

    // GET ALL
    public List<CompetitionResponse> getAll() {

        return competitionRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // GET BY ID
    public CompetitionResponse getById(Integer id) {

        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Competition not found"
                ));

        return toResponse(competition);
    }

    // UPDATE
    public CompetitionResponse update(
            Integer id,
            CompetitionRequest request) {

        Competition existing = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Competition not found"
                ));

        String name = request.getName();
        String code = request.getCode().trim().toUpperCase();

        competitionRepository.findByName(name)
                .filter(comp -> !comp.getId().equals(id))
                .ifPresent(comp -> {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Competition name already exists"
                    );
                });

        competitionRepository.findByCode(code)
                .filter(comp -> !comp.getId().equals(id))
                .ifPresent(comp -> {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Competition code already exists"
                    );
                });

        existing.setName(name);
        existing.setCode(code);
        existing.setCountry(request.getCountry());

        Competition updated = competitionRepository.save(existing);

        return toResponse(updated);
    }

    // DELETE
    public void delete(Integer id) {

        Competition competition = competitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Competition not found"
                ));

        competitionRepository.delete(competition);
    }

    // CONVERT ENTITY TO RESPONSE DTO
    private CompetitionResponse toResponse(Competition competition) {

        return new CompetitionResponse(
                competition.getId(),
                competition.getCode(),
                competition.getName(),
                competition.getCountry()
        );
    }
}
