package com.backend.match.repository.match;

import com.backend.match.entity.Match;
import com.backend.match.enums.MatchStatus;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;

public final class MatchSpecifications {

    private MatchSpecifications() {}

    public static Specification<Match> all() {
        return (root, query, cb) -> cb.conjunction();
    }

    public static Specification<Match> publicCatalog(LocalDateTime now) {
        return (root, query, cb) -> cb.and(
                cb.isTrue(root.get("published")),
                cb.greaterThan(root.<LocalDateTime>get("kickoffAt"), now),
                root.get("status").in(MatchStatus.SCHEDULED, MatchStatus.TIMED));
    }

    public static Specification<Match> published(boolean published) {
        return (root, query, cb) -> cb.equal(root.get("published"), published);
    }

    public static Specification<Match> competitionCode(String code) {
        return (root, query, cb) -> cb.equal(root.get("competition").get("code"), code);
    }

    public static Specification<Match> competitionId(Integer competitionId) {
        return (root, query, cb) -> cb.equal(root.get("competition").get("id"), competitionId);
    }

    public static Specification<Match> teamId(Integer teamId) {
        return (root, query, cb) -> cb.or(
                cb.equal(root.get("homeTeam").get("id"), teamId),
                cb.equal(root.get("awayTeam").get("id"), teamId));
    }

    public static Specification<Match> status(MatchStatus status) {
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<Match> season(Integer season) {
        return (root, query, cb) -> cb.equal(root.get("season"), season);
    }

    public static Specification<Match> kickoffFrom(LocalDateTime from) {
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("kickoffAt"), from);
    }

    public static Specification<Match> kickoffTo(LocalDateTime to) {
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.get("kickoffAt"), to);
    }
}