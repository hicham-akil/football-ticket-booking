package com.backend.comptition.mapper;

import com.backend.comptition.dto.CompetitionRequest;
import com.backend.comptition.dto.CompetitionResponse;
import com.backend.comptition.entity.Competition;
import org.springframework.stereotype.Component;

@Component
public class CompetitionMapper {

    public Competition toEntity(CompetitionRequest request) {

        Competition competition = new Competition();

        competition.setCode(request.getCode().trim().toUpperCase());
        competition.setName(request.getName().trim());
        competition.setCountry(request.getCountry().trim());

        return competition;
    }

    public CompetitionResponse toResponse(Competition competition) {

        return new CompetitionResponse(
                competition.getId(),
                competition.getCode(),
                competition.getName(),
                competition.getCountry()
        );
    }
}