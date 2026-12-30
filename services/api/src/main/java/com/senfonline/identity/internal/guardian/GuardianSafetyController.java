package com.senfonline.identity.internal.guardian;

import com.senfonline.identity.AgeBand;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.guardian-safety.enabled:false}")
class GuardianSafetyController {
    private final GuardianSafetyService service;
    GuardianSafetyController(GuardianSafetyService service) { this.service = service; }

    @GetMapping({"/api/v1/me/safety", "/api/v1/auth/web/me/safety"})
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt) {
        return noStore(HttpStatus.OK, service.read(user(jwt), session(jwt)));
    }
    @PutMapping({"/api/v1/me/age-band", "/api/v1/auth/web/me/age-band"})
    ResponseEntity<?> declare(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AgeInput input) {
        return noStore(HttpStatus.OK, service.declare(user(jwt), session(jwt), input.ageBand()));
    }
    @PostMapping({"/api/v1/me/guardian-pairing", "/api/v1/auth/web/me/guardian-pairing"})
    ResponseEntity<?> create(@AuthenticationPrincipal Jwt jwt, HttpServletRequest request) {
        return noStore(HttpStatus.CREATED, service.create(user(jwt), session(jwt), request.getRemoteAddr()));
    }
    @DeleteMapping({"/api/v1/me/guardian-pairing", "/api/v1/auth/web/me/guardian-pairing"})
    ResponseEntity<?> cancel(@AuthenticationPrincipal Jwt jwt) {
        service.cancel(user(jwt), session(jwt));
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }
    @PostMapping({"/api/v1/me/guardian-claims", "/api/v1/auth/web/me/guardian-claims"})
    ResponseEntity<?> claim(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PairInput input, HttpServletRequest request) {
        return noStore(HttpStatus.CREATED, service.claim(user(jwt), session(jwt), input.token(), request.getRemoteAddr()));
    }
    @GetMapping({"/api/v1/me/guardian-links", "/api/v1/auth/web/me/guardian-links"})
    ResponseEntity<?> links(@AuthenticationPrincipal Jwt jwt) {
        return noStore(HttpStatus.OK, Map.of("items", service.links(user(jwt), session(jwt))));
    }
    @DeleteMapping({"/api/v1/me/guardian-links/{id}", "/api/v1/auth/web/me/guardian-links/{id}"})
    ResponseEntity<?> revoke(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
        service.revoke(user(jwt), session(jwt), id);
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL, "no-store").build();
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }
    private static ResponseEntity<?> noStore(HttpStatus status, Object body) {
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store").body(body);
    }

    @ExceptionHandler(GuardianSafetyService.SafetyFailure.class)
    ResponseEntity<?> failure(GuardianSafetyService.SafetyFailure failure) {
        return problem(failure.status, failure.code);
    }
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST, "INVALID_REQUEST"); }
    private static ResponseEntity<?> problem(HttpStatus status, String code) {
        ProblemDetail detail = ProblemDetail.forStatus(status);
        detail.setProperty("code", code);
        var response = ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store");
        if (status == HttpStatus.TOO_MANY_REQUESTS) response.header("Retry-After", "600");
        return response.body(detail);
    }

    record AgeInput(@NotNull AgeBand ageBand) {}
    record PairInput(@NotBlank @Size(max = 100) String token) {
        @Override public String toString() { return "PairInput[redacted]"; }
    }
}
