// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest.errors;

import city.draco.baccaraco.service.exception.DomainException;
import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class ExceptionTranslator {

    public record ErrorBody(String message, String reference) {}

    @ExceptionHandler(DomainException.class)
    public ResponseEntity<ErrorBody> expected(DomainException failure) {
        return response(failure.status, failure.getMessage());
    }

    @ExceptionHandler({ HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class })
    public ResponseEntity<ErrorBody> malformed(Exception ignored) {
        return response(400, "The request format was not accepted");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorBody> conflict(Exception ignored) {
        return response(409, "The operation conflicts with existing data");
    }

    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErrorBody> wrongMethod(Exception ignored) {
        return response(405, "That HTTP method is not supported");
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<ErrorBody> missingResource(Exception ignored) {
        return response(404, "Resource not found");
    }

    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<ErrorBody> denied(Exception ignored) {
        return response(403, "Access is not permitted");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorBody> unexpected(Exception failure) {
        String reference = UUID.randomUUID().toString();
        LoggerFactory.getLogger(ExceptionTranslator.class).error("API failure {}", reference, failure);
        return ResponseEntity.status(500).body(new ErrorBody("The operation could not be completed", reference));
    }

    private ResponseEntity<ErrorBody> response(int status, String message) {
        return ResponseEntity.status(status).body(new ErrorBody(message, UUID.randomUUID().toString()));
    }
}
