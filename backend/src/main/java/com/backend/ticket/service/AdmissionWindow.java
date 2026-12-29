package com.backend.ticket.service;

import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Set;

@ConfigurationProperties("app.admission")
public record AdmissionWindow(Duration beforeKickoff, Duration afterKickoff) {
    private static final Set<MatchStatus> ADMIT = Set.of(
            MatchStatus.SCHEDULED, MatchStatus.TIMED, MatchStatus.IN_PLAY);

    public AdmissionWindow {
        if (beforeKickoff == null || afterKickoff == null || beforeKickoff.isNegative() || afterKickoff.isNegative())
            throw new IllegalArgumentException("Admission windows must be nonnegative durations");
    }

    String rejection(Match match, LocalDateTime now) {
        if (!match.isPublished() || !ADMIT.contains(match.getStatus()))
            return "Match is not open for admission";
        if (now.isBefore(match.getKickoffAt().minus(beforeKickoff)))
            return "Admission has not opened yet";
        if (now.isAfter(match.getKickoffAt().plus(afterKickoff)))
            return "Admission window has closed";
        return null;
    }
}
