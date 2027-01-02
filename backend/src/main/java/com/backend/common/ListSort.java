package com.backend.common;

import com.backend.common.exception.InvalidFieldException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Set;

public final class ListSort {
    private ListSort() {}

    public static Pageable stable(Pageable page) {
        return stable(page, Sort.by("id"));
    }

    public static Pageable stable(Pageable page, Sort fallback) {
        return stable(page, fallback, "id");
    }

    public static Pageable stable(Pageable page, Sort fallback, String tieBreaker) {
        if (page.isUnpaged()) return page;
        Sort sort = page.getSortOr(fallback);
        if (sort.getOrderFor(tieBreaker) == null) sort = sort.and(Sort.by(tieBreaker));
        return PageRequest.of(page.getPageNumber(), page.getPageSize(), sort);
    }

    public static void validate(Pageable pageable, String... fields) {
        // Spring computes a long offset, but JPA setFirstResult accepts only an int.
        if (pageable.isPaged() && pageable.getOffset() > Integer.MAX_VALUE) {
            throw new InvalidFieldException("page", "Page is too large for the requested page size.");
        }
        var allowed = Set.of(fields);
        for (var order : pageable.getSort()) {
            if (!allowed.contains(order.getProperty())) {
                throw new InvalidFieldException("sort", "Unsupported sort field");
            }
        }
    }
}
