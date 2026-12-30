package com.senfonline.identity.internal.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class SessionController {
    private static final String ACCESS_COOKIE = "__Host-senf-access";
    private static final String REFRESH_COOKIE = "__Host-senf-refresh";
    private final SessionService sessions;
    private final JdbcTemplate jdbc;

    SessionController(SessionService sessions, JdbcTemplate jdbc) {
        this.sessions = sessions;
        this.jdbc = jdbc;
    }

    @PostMapping("/api/v1/auth/login")
    ResponseEntity<?> login(@Valid @RequestBody LoginInput input, HttpServletRequest request) {
        return sessions.login(input.email(), input.password(), input.mfaCode(), request.getRemoteAddr())
                .<ResponseEntity<?>>map(this::mobileResponse).orElseGet(this::unauthorized);
    }

    @PostMapping("/api/v1/auth/refresh")
    ResponseEntity<?> refresh(@Valid @RequestBody RefreshInput input, HttpServletRequest request) {
        return sessions.refresh(input.refreshToken(), request.getRemoteAddr())
                .<ResponseEntity<?>>map(this::mobileResponse).orElseGet(this::unauthorized);
    }

    @PostMapping("/api/v1/auth/logout")
    ResponseEntity<Void> logout(@Valid @RequestBody RefreshInput input, HttpServletRequest request) {
        sessions.logout(input.refreshToken(), request.getRemoteAddr());
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    @GetMapping("/api/v1/auth/web/csrf")
    ResponseEntity<Map<String, String>> csrf(CsrfToken csrf) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(Map.of("token", csrf.getToken(), "headerName", csrf.getHeaderName()));
    }

    @PostMapping("/api/v1/auth/web/login")
    ResponseEntity<?> webLogin(@Valid @RequestBody LoginInput input, HttpServletRequest request) {
        return sessions.login(input.email(), input.password(), input.mfaCode(), request.getRemoteAddr())
                .<ResponseEntity<?>>map(this::webResponse).orElseGet(this::unauthorized);
    }

    @PostMapping("/api/v1/auth/web/refresh")
    ResponseEntity<?> webRefresh(@CookieValue(name = REFRESH_COOKIE, required = false) String token,
                                 HttpServletRequest request) {
        return sessions.refresh(token, request.getRemoteAddr()).<ResponseEntity<?>>map(this::webResponse)
                .orElseGet(() -> ResponseEntity.status(401).headers(clearCookies()).body(problem(HttpStatus.UNAUTHORIZED,
                        "INVALID_SESSION", "Invalid or expired session.")));
    }

    @PostMapping("/api/v1/auth/web/logout")
    ResponseEntity<Void> webLogout(@CookieValue(name = REFRESH_COOKIE, required = false) String token,
                                   HttpServletRequest request) {
        sessions.logout(token, request.getRemoteAddr());
        return ResponseEntity.noContent().headers(clearCookies()).build();
    }

    @GetMapping({"/api/v1/me", "/api/v1/auth/web/me"})
    ResponseEntity<?> me(@AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) return unauthorized();
        UUID userId = UUID.fromString(jwt.getSubject());
        // The decoder already checks session status; read minimal current account data.
        List<Map<String, Object>> users = jdbc.queryForList("""
                SELECT id, display_name AS "displayName", locale, time_zone AS "timeZone",
                    status, eligibility_state AS "eligibilityState" FROM users
                WHERE id = ? AND status = 'ACTIVE' AND email_verified_at IS NOT NULL
                """, userId);
        if (users.isEmpty()) return unauthorized();
        Map<String, Object> data = new java.util.LinkedHashMap<>(users.getFirst());
        data.put("roles", jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ? ORDER BY role", String.class, userId));
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store").body(data);
    }

    private ResponseEntity<?> mobileResponse(SessionService.SessionTokens tokens) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(Map.of("accessToken", tokens.accessToken(), "refreshToken", tokens.refreshToken(),
                        "tokenType", "Bearer", "refreshExpiresAt", tokens.refreshExpiresAt().toString(),
                        "expiresIn", Math.max(0, Math.min(SessionTokenIssuer.ACCESS_SECONDS,
                                Duration.between(Instant.now(), tokens.refreshExpiresAt()).toSeconds()))));
    }

    private ResponseEntity<?> webResponse(SessionService.SessionTokens tokens) {
        Duration refreshTtl = Duration.between(Instant.now(), tokens.refreshExpiresAt());
        if (refreshTtl.isNegative()) refreshTtl = Duration.ZERO;
        Duration accessTtl = refreshTtl.compareTo(Duration.ofSeconds(SessionTokenIssuer.ACCESS_SECONDS)) < 0
                ? refreshTtl : Duration.ofSeconds(SessionTokenIssuer.ACCESS_SECONDS);
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .header(HttpHeaders.SET_COOKIE, cookie(ACCESS_COOKIE, tokens.accessToken(), accessTtl).toString(),
                        cookie(REFRESH_COOKIE, tokens.refreshToken(), refreshTtl).toString())
                .body(Map.of("status", "AUTHENTICATED"));
    }

    private static ResponseCookie cookie(String name, String value, Duration ttl) {
        return ResponseCookie.from(name, value).path("/").httpOnly(true).secure(true)
                .sameSite("Strict").maxAge(ttl).build();
    }

    private static HttpHeaders clearCookies() {
        HttpHeaders headers = new HttpHeaders();
        headers.setCacheControl("no-store");
        headers.add(HttpHeaders.SET_COOKIE, cookie(ACCESS_COOKIE, "", Duration.ZERO).toString());
        headers.add(HttpHeaders.SET_COOKIE, cookie(REFRESH_COOKIE, "", Duration.ZERO).toString());
        return headers;
    }

    private ResponseEntity<ProblemDetail> unauthorized() {
        return ResponseEntity.status(401).header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(problem(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials or session."));
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) {
        return ResponseEntity.badRequest().body(problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Check the supplied fields."));
    }

    @ExceptionHandler(SessionThrottledException.class)
    ResponseEntity<ProblemDetail> throttled() {
        return ResponseEntity.status(429).header("Retry-After", "600")
                .body(problem(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Try again later."));
    }

    private static ProblemDetail problem(HttpStatus status, String code, String message) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(status, message);
        detail.setProperty("code", code);
        return detail;
    }

    record LoginInput(@NotBlank @Size(max = 320) String email, @NotBlank @Size(max = 128) String password,
                      @Size(max = 6) String mfaCode) {
        @Override public String toString() { return "LoginInput[redacted]"; }
    }

    record RefreshInput(@NotBlank @Size(max = 100) String refreshToken) {
        @Override public String toString() { return "RefreshInput[redacted]"; }
    }
}
