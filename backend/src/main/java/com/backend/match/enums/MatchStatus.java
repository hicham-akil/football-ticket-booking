package com.backend.match.enums;

public enum MatchStatus {
    SCHEDULED,
    TIMED,
    IN_PLAY,
    PAUSED,
    EXTRA_TIME,
    PENALTY_SHOOTOUT,
    FINISHED,
    SUSPENDED,
    POSTPONED,
    CANCELLED,
    AWARDED;

    public boolean allowsBooking() {
        return this == SCHEDULED || this == TIMED;
    }
}
