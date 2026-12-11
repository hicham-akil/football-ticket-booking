package com.backend.match.repository;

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
}