package com.backend.ticket.service;

import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AdmissionWindowTest {
    private final LocalDateTime kickoff = LocalDateTime.of(2027, 1, 1, 0, 15);
    private final AdmissionWindow window = new AdmissionWindow(Duration.ofHours(2), Duration.ofMinutes(30));

    @Test
    void inclusiveEdgesAndCustomDurations() {
        var match = Match.create(1, null, 2027, 1, null, null, null, kickoff, MatchStatus.TIMED, null);
        assertThat(window.rejection(match, kickoff)).isNotNull();
        match.setPublished(true);
        assertThat(window.rejection(match, kickoff.minusHours(2).minusNanos(1))).contains("not opened");
        assertThat(window.rejection(match, kickoff.minusHours(2))).isNull();
        assertThat(window.rejection(match, kickoff.plusMinutes(30))).isNull();
        assertThat(window.rejection(match, kickoff.plusMinutes(30).plusNanos(1))).contains("closed");
        var custom = new AdmissionWindow(Duration.ofMinutes(10), Duration.ZERO);
        assertThat(custom.rejection(match, kickoff.minusMinutes(11))).isNotNull();
        assertThat(custom.rejection(match, kickoff)).isNull();
        assertThat(custom.rejection(match, kickoff.plusSeconds(1))).isNotNull();
        assertThatThrownBy(() -> new AdmissionWindow(Duration.ofMinutes(-1), Duration.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void onlyExplicitlyPermittedStatusesAllowEntry() {
        var allowed = Set.of(MatchStatus.SCHEDULED, MatchStatus.TIMED, MatchStatus.IN_PLAY);
        for (MatchStatus status : MatchStatus.values()) {
            var match = Match.create(1, null, 2027, 1, null, null, null, kickoff, status, null);
            match.setPublished(true);
            assertThat(window.rejection(match, kickoff) == null).as(status.name()).isEqualTo(allowed.contains(status));
        }
    }
}
