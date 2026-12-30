package com.senfonline.identity.internal.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class AccountSecurityController {
    private final AccountSecurityService service;
    AccountSecurityController(AccountSecurityService service) { this.service = service; }

    @GetMapping({"/api/v1/me/sessions", "/api/v1/auth/web/me/sessions"})
    ResponseEntity<?> sessions(@AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) return problem(HttpStatus.UNAUTHORIZED, "INVALID_SESSION", "Invalid session.");
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(Map.of("items", service.list(userId(jwt), sessionId(jwt))));
    }

    @DeleteMapping({"/api/v1/me/sessions/{id}", "/api/v1/auth/web/me/sessions/{id}"})
    ResponseEntity<?> revoke(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id, HttpServletRequest request) {
        if (jwt == null) return problem(HttpStatus.UNAUTHORIZED, "INVALID_SESSION", "Invalid session.");
        if (!service.revoke(userId(jwt), sessionId(jwt), id)) {
            return problem(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Session not found.");
        }
        if (id.equals(sessionId(jwt)) && isWeb(request)) return ResponseEntity.noContent().headers(clearCookies()).build();
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    @PostMapping({"/api/v1/me/password", "/api/v1/auth/web/me/password"})
    ResponseEntity<?> changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangeInput input,
                                      HttpServletRequest request) {
        if (jwt == null) return problem(HttpStatus.UNAUTHORIZED, "INVALID_SESSION", "Invalid session.");
        if (!service.changePassword(userId(jwt), sessionId(jwt), input.currentPassword(),
                input.newPassword(), request.getRemoteAddr())) {
            return problem(HttpStatus.BAD_REQUEST, "PASSWORD_CHANGE_FAILED", "Check the current and new password.");
        }
        if (isWeb(request)) return ResponseEntity.noContent().headers(clearCookies()).build();
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    private static boolean isWeb(HttpServletRequest request) {
        return request.getServletPath().startsWith("/api/v1/auth/web/");
    }
    private static UUID userId(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID sessionId(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }

    private static HttpHeaders clearCookies() {
        HttpHeaders headers = new HttpHeaders();
        headers.setCacheControl("no-store");
        for (String name : new String[]{"__Host-senf-access", "__Host-senf-refresh"}) {
            headers.add(HttpHeaders.SET_COOKIE, ResponseCookie.from(name, "").path("/")
                    .httpOnly(true).secure(true).sameSite("Strict").maxAge(Duration.ZERO).build().toString());
        }
        return headers;
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) {
        return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Check the supplied fields.");
    }

    @ExceptionHandler(SessionThrottledException.class)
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

    record ChangeInput(@NotBlank @Size(max = 128) String currentPassword,
                       @NotBlank @Size(min = 15, max = 128) String newPassword) {
        @Override public String toString() { return "ChangeInput[redacted]"; }
    }
}
