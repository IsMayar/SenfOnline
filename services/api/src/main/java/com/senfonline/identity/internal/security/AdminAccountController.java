package com.senfonline.identity.internal.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/auth/web/admin/accounts")
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false}")
class AdminAccountController {
    private final AdminAccountService service;
    AdminAccountController(AdminAccountService service) { this.service = service; }

    @GetMapping("/{target}")
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID target) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.read(user(jwt), session(jwt), target));
    }

    @PostMapping("/{target}/{operation}")
    ResponseEntity<?> mutate(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID target, @PathVariable String operation,
                             @Valid @RequestBody ChangeInput input, HttpServletRequest request) {
        AdminAccountService.Action action = switch (operation) {
            case "suspend" -> AdminAccountService.Action.SUSPEND;
            case "reinstate" -> AdminAccountService.Action.REINSTATE;
            case "grant-role" -> AdminAccountService.Action.GRANT_ROLE;
            case "remove-role" -> AdminAccountService.Action.REMOVE_ROLE;
            default -> null;
        };
        if (action == null) return problem(HttpStatus.NOT_FOUND, "UNKNOWN_ACTION");
        AdminAccountService.Result result = service.mutate(user(jwt), session(jwt), target, action,
                input.version(), input.mfaCode(), input.role(), input.reason(), request.getRemoteAddr());
        if (result.account() == null) return problem(result.status(), result.code());
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").body(result.account());
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }

    @ExceptionHandler(AdminAccountService.AdminFailure.class)
    ResponseEntity<ProblemDetail> failure(AdminAccountService.AdminFailure failure) {
        return problem(failure.status, failure.code);
    }
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST"); }
    @ExceptionHandler(SessionThrottledException.class)
    ResponseEntity<ProblemDetail> throttled() {
        ProblemDetail detail = ProblemDetail.forStatus(HttpStatus.TOO_MANY_REQUESTS);
        detail.setProperty("code", "RATE_LIMITED");
        return ResponseEntity.status(429).header("Retry-After", "600").header(HttpHeaders.CACHE_CONTROL, "no-store").body(detail);
    }
    private static ResponseEntity<ProblemDetail> problem(HttpStatus status, String code) {
        ProblemDetail detail = ProblemDetail.forStatus(status);
        detail.setProperty("code", code);
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store").body(detail);
    }

    record ChangeInput(@NotNull @PositiveOrZero Long version,
                       @NotNull @Pattern(regexp = "[0-9]{6}") String mfaCode,
                       @Size(max = 32) String role, @Size(max = 32) String reason) {
        @Override public String toString() { return "ChangeInput[redacted]"; }
    }
}
