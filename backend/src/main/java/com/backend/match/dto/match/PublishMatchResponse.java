package com.backend.match.dto.match;

public record PublishMatchResponse(
        Integer matchId,
        int seatsCreated,
        int maxTicketsPerUser
) {}