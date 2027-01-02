package com.backend.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> fieldErrors,
        String code
) {
    public ErrorResponse(Instant timestamp, int status, String error, String message, String path,
                         Map<String, String> fieldErrors) {
        this(timestamp, status, error, message, path, fieldErrors, defaultCode(status, fieldErrors));
    }

    private static String defaultCode(int status, Map<String, String> fields) {
        var resolved = org.springframework.http.HttpStatus.resolve(status);
        if (status == 400 && fields != null)
            return fields.containsKey("sort") ? "INVALID_SORT" : "VALIDATION_FAILED";
        return resolved == null ? "HTTP_" + status : resolved.name();
    }
}
