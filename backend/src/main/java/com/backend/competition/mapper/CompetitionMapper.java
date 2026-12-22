package com.backend.competition.mapper;

import com.backend.competition.dto.CompetitionRequest;
import com.backend.competition.dto.CompetitionResponse;
import com.backend.competition.entity.Competition;
import org.springframework.stereotype.Component;

@Component
public class CompetitionMapper {

    public Competition toEntity(CompetitionRequest request) {
        return Competition.create(
                request.code().trim().toUpperCase(),
                request.name().trim(),
                request.country().trim()
        );
    }

    public void updateEntity(Competition competition, CompetitionRequest request) {
        competition.setCode(request.code().trim().toUpperCase());
        competition.setName(request.name().trim());
        competition.setCountry(request.country().trim());
    }

    public CompetitionResponse toResponse(Competition competition) {
        return new CompetitionResponse(
                competition.getId(),
                competition.getCode(),
                competition.getName(),
                competition.getCountry(),
                com.backend.common.CountryFlags.key(competition.getCountry())
        );
    }
}