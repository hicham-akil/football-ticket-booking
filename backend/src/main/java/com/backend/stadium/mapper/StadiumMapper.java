package com.backend.stadium.mapper;

import com.backend.stadium.dto.StadiumResponse;
import com.backend.stadium.entity.Stadium;
import org.springframework.stereotype.Component;

@Component
public class StadiumMapper {

    public StadiumResponse toResponse(Stadium stadium) {
        return new StadiumResponse(
                stadium.getId(),
                stadium.getName(),
                stadium.getCity(),
                stadium.getCountry(),
                stadium.getCreatedAt(),
                stadium.getUpdatedAt(),
                com.backend.common.CountryFlags.key(stadium.getCountry())
        );
    }
}
