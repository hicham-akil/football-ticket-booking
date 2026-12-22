package com.backend.common;

import com.backend.common.exception.InvalidFieldException;
import org.springframework.data.domain.Pageable;

import java.util.Set;

public final class ListSort {
    private ListSort() {}

    public static void validate(Pageable pageable, String... fields) {
        var allowed = Set.of(fields);
        for (var order : pageable.getSort()) {
            if (!allowed.contains(order.getProperty())) {
                throw new InvalidFieldException("sort", "Unsupported sort field");
            }
        }
    }
}
