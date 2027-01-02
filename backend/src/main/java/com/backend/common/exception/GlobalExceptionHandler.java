package com.backend.common.exception;

import com.backend.common.response.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import com.backend.match.dto.match.PublishMatchRequest;
import org.springframework.web.bind.MissingServletRequestParameterException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    private final Clock clock;

    @ExceptionHandler(InvalidFieldException.class)
    public ResponseEntity<ErrorResponse> handleInvalidField(InvalidFieldException ex, HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "Validation failed", request,
                Map.of(ex.field(), ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex,
                                                          HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(error.getField(),
                    error.getDefaultMessage() != null ? error.getDefaultMessage() : "Invalid value");
        }
        if (ex.getBindingResult().getTarget() instanceof PublishMatchRequest publish) {
            if (fieldErrors.containsKey("maxTicketsPerUser")) {
                fieldErrors.put("cap", fieldErrors.get("maxTicketsPerUser"));
            }
            if (publish.zonePrices() != null) {
                for (int i = 0; i < publish.zonePrices().size(); i++) {
                    var zone = publish.zonePrices().get(i);
                    String error = fieldErrors.get("zonePrices[" + i + "].price");
                    if (zone != null && zone.zoneId() != null && error != null) {
                        fieldErrors.putIfAbsent("zone-" + zone.zoneId(), error);
                    }
                }
            }
        }
        return buildResponse(HttpStatus.BAD_REQUEST, "Validation failed", request, fieldErrors);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(ConstraintViolationException ex,
                                                                   HttpServletRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(violation -> {
            String path = violation.getPropertyPath().toString();
            fieldErrors.putIfAbsent(path, violation.getMessage());
            fieldErrors.putIfAbsent(path.substring(path.lastIndexOf('.') + 1), violation.getMessage());
        });
        return buildResponse(HttpStatus.BAD_REQUEST, "Validation failed", request, fieldErrors);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadableBody(HttpMessageNotReadableException ex,
                                                              HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "Malformed request body", request, null);
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                                            HttpServletRequest request) {
        return buildResponse(HttpStatus.BAD_REQUEST, "Invalid parameter: " + ex.getName(), request,
                Map.of(ex.getName(), "Invalid parameter: " + ex.getName()));
    }

    @ExceptionHandler(BookingConflict.class)
    public ResponseEntity<ErrorResponse> handleBookingConflict(BookingConflict ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ErrorResponse(clock.instant(), 409,
                "Conflict", ex.getReason(), request.getRequestURI(), null, ex.code().name()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> handleResponseStatus(ResponseStatusException ex,
                                                              HttpServletRequest request) {
        String message = ex.getReason() != null ? ex.getReason() : "Request failed";
        if (ex.getStatusCode().is5xxServerError() && ex.getStatusCode().value() != 503)
            message = "Service temporarily unavailable";
        return buildResponse(ex.getStatusCode(), message, request, null);
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(AccessDeniedException ex,
                                                            HttpServletRequest request) {
        return buildResponse(HttpStatus.FORBIDDEN, "Access denied", request, null);
    }

    @ExceptionHandler(org.springframework.data.redis.RedisConnectionFailureException.class)
    public ResponseEntity<ErrorResponse> handleStoreUnavailable(HttpServletRequest request) {
        return buildResponse(HttpStatus.SERVICE_UNAVAILABLE, "Service temporarily unavailable", request, null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrity(DataIntegrityViolationException ex,
                                                             HttpServletRequest request) {
        log.warn("Data integrity violation on {} {}", request.getMethod(),
                request.getAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        return buildResponse(HttpStatus.CONFLICT,
                "Operation conflicts with existing data or constraints", request, null);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpected(Exception ex, HttpServletRequest request) {
        if (ex instanceof MissingServletRequestParameterException missing) {
            return buildResponse(HttpStatus.BAD_REQUEST, "Request failed", request,
                    Map.of(missing.getParameterName(), "This parameter is required"));
        }
        if (ex instanceof org.springframework.web.ErrorResponse framework) {
            return buildResponse(framework.getStatusCode(), "Request failed", request, null);
        }
        log.error("Unhandled {} during {} {}", ex.getClass().getSimpleName(), request.getMethod(),
                request.getAttribute(org.springframework.web.servlet.HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred", request, null);
    }
    private ResponseEntity<ErrorResponse> buildResponse(HttpStatusCode statusCode,
                                                        String message,
                                                        HttpServletRequest request,
                                                        Map<String, String> fieldErrors) {
        if (statusCode.value() == 400 && (fieldErrors == null || fieldErrors.isEmpty())) {
            fieldErrors = Map.of("_form", message);
        }
        HttpStatus resolved = HttpStatus.resolve(statusCode.value());
        String error = resolved != null ? resolved.getReasonPhrase() : statusCode.toString();

        ErrorResponse body = new ErrorResponse(
                clock.instant(),
                statusCode.value(),
                error,
                message,
                request.getRequestURI(),
                fieldErrors
        );
        return ResponseEntity.status(statusCode).body(body);
    }
}
