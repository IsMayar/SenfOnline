package com.senfonline.identity.internal.registration;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpHeaders;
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
@RequestMapping("/api/v1/auth/password")
@ConditionalOnExpression("${senfonline.registration.enabled:false} && ${senfonline.sessions.enabled:false} && ${senfonline.recovery.enabled:false}")
class PasswordRecoveryController {
    private static final Map<String, String> ACCEPTED =
            Map.of("message", "If this account can receive password recovery, check your email.");
    private final PasswordRecoveryService service;

    PasswordRecoveryController(PasswordRecoveryService service) { this.service = service; }

    @PostMapping("/forgot")
    ResponseEntity<Map<String, String>> forgot(@Valid @RequestBody ForgotInput input, HttpServletRequest request) {
        service.forgot(input.email(), request.getRemoteAddr());
        return ResponseEntity.accepted().header(HttpHeaders.CACHE_CONTROL, "no-store").body(ACCEPTED);
    }

    @PostMapping("/verify-reset-token")
    ResponseEntity<?> verifyResetToken(@Valid @RequestBody VerifyResetInput input, HttpServletRequest request) {
        if (!service.verifyResetToken(input.token(), request.getRemoteAddr())) {
            return problem(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN", "Reset token invalid or expired.");
        }
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    @PostMapping("/reset")
    ResponseEntity<?> reset(@Valid @RequestBody ResetInput input, HttpServletRequest request) {
        if (!service.reset(input.token(), input.newPassword(), request.getRemoteAddr())) {
            return problem(HttpStatus.BAD_REQUEST, "INVALID_RESET", "Reset token invalid or expired, or password invalid.");
        }
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    @ExceptionHandler({IllegalArgumentException.class, MethodArgumentNotValidException.class,
            HttpMessageNotReadableException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) {
        return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Check the supplied fields.");
    }

    @ExceptionHandler(RegistrationThrottledException.class)
    ResponseEntity<ProblemDetail> throttled() {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, "Try again later.");
        detail.setProperty("code", "RATE_LIMITED");
        return ResponseEntity.status(429).header("Retry-After", "600").header(HttpHeaders.CACHE_CONTROL, "no-store").body(detail);
    }

    private static ResponseEntity<ProblemDetail> problem(HttpStatus status, String code, String message) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(status, message);
        detail.setProperty("code", code);
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store").body(detail);
    }

    record ForgotInput(@NotBlank @Size(max = 320) String email) {
        @Override public String toString() { return "ForgotInput[redacted]"; }
    }

    record VerifyResetInput(@NotBlank @Size(max = 100) String token) {
        @Override public String toString() { return "VerifyResetInput[redacted]"; }
    }

    record ResetInput(@NotBlank @Size(max = 100) String token,
                      @NotBlank @Size(min = 15, max = 128) String newPassword) {
        @Override public String toString() { return "ResetInput[redacted]"; }
    }
}
