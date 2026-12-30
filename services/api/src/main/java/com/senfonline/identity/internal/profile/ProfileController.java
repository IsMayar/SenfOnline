package com.senfonline.identity.internal.profile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class ProfileController {
    private final ProfileService service;

    ProfileController(ProfileService service) { this.service = service; }

    @GetMapping({"/api/v1/me/profile", "/api/v1/auth/web/me/profile"})
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.read(user(jwt), session(jwt)));
    }

    @PutMapping({"/api/v1/me/profile", "/api/v1/auth/web/me/profile"})
    ResponseEntity<?> update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileInput input) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(service.update(user(jwt), session(jwt), input.displayName(), input.locale(),
                        input.timeZone(), input.theme(), input.version()));
    }

    @GetMapping({"/api/v1/me/permissions", "/api/v1/auth/web/me/permissions"})
    ResponseEntity<?> permissions(@AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(Map.of("permissions", service.permissions(user(jwt), session(jwt))));
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }

    @ExceptionHandler(ProfileService.ProfileFailure.class)
    ResponseEntity<ProblemDetail> failure(ProfileService.ProfileFailure failure) {
        return problem(failure.status, failure.code, failure.getMessage());
    }

    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    ResponseEntity<ProblemDetail> invalid(Exception ignored) {
        return problem(HttpStatus.BAD_REQUEST, "INVALID_PROFILE", "Check the supplied profile fields.");
    }

    private static ResponseEntity<ProblemDetail> problem(HttpStatus status, String code, String message) {
        ProblemDetail detail = ProblemDetail.forStatusAndDetail(status, message);
        detail.setProperty("code", code);
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store").body(detail);
    }

    record ProfileInput(@NotBlank @Size(max = 120) String displayName,
                        @NotBlank @Size(max = 16) String locale,
                        @NotBlank @Size(max = 64) String timeZone,
                        @NotBlank @Size(max = 16) String theme,
                        @NotNull @PositiveOrZero Long version) {}
}
