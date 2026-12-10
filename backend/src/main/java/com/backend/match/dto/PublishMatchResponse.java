package com.backend.match.dto;

public record PublishMatchResponse(
        Integer matchId,
        int seatsCreated,
        int maxTicketsPerUser
) {}