package com.senfonline.identity.internal.registration;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@ConditionalOnProperty(name = "senfonline.registration.enabled", havingValue = "true")
class RegistrationController {
    private static final Map<String, String> ACCEPTED = Map.of(
            "message", "If this address can receive verification, check your email.");
    private final RegistrationService service;

    RegistrationController(RegistrationService service) {
        this.service = service;
    }

    @PostMapping("/register")
    ResponseEntity<Map<String, String>> register(@Valid @RequestBody RegistrationInput input,
                                                  HttpServletRequest request) {
        service.register(input, request.getRemoteAddr());
        return ResponseEntity.accepted().body(ACCEPTED);
    }

    @PostMapping("/resend-verification")
    ResponseEntity<Map<String, String>> resend(@Valid @RequestBody EmailInput input,
                                                HttpServletRequest request) {
        service.resend(input.email(), request.getRemoteAddr());
        return ResponseEntity.accepted().body(ACCEPTED);
    }

    @PostMapping("/verify-email")
    ResponseEntity<?> verify(@Valid @RequestBody TokenInput input, HttpServletRequest request) {
        if (!service.verify(input.token(), request.getRemoteAddr())) {
            return problem(HttpStatus.BAD_REQUEST, "INVALID_VERIFICATION", "Verification token invalid or expired.");
        }
        return ResponseEntity.ok(Map.of("status", "VERIFIED"));
    }

    @ExceptionHandler({IllegalArgumentException.class, MethodArgumentNotValidException.class,
            HttpMessageNotReadableException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) {
        return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Check the supplied fields.");
    }

    @ExceptionHandler(RegistrationThrottledException.class)
    ResponseEntity<ProblemDetail> throttled() {
        return ResponseEntity.status(429).header("Retry-After", "600")
                .body(detail(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Try again later."));
    }

    private static ResponseEntity<ProblemDetail> problem(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(detail(status, code, message));
    }

    private static ProblemDetail detail(HttpStatus status, String code, String message) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, message);
        problem.setProperty("code", code);
        return problem;
    }

    record EmailInput(@NotBlank @Size(max = 320) String email) {
        @Override public String toString() { return "EmailInput[redacted]"; }
    }

    record TokenInput(@NotBlank @Size(max = 100) String token) {
        @Override public String toString() { return "TokenInput[redacted]"; }
    }
}
