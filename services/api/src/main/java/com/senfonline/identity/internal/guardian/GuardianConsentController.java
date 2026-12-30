package com.senfonline.identity.internal.guardian;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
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
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.guardian-safety.enabled:false} && ${senfonline.guardian-review.enabled:false}")
class GuardianConsentController {
    private final GuardianConsentService service;
    GuardianConsentController(GuardianConsentService service) { this.service=service; }

    @GetMapping({"/api/v1/me/guardian-links/{id}/review", "/api/v1/auth/web/me/guardian-links/{id}/review"})
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(service.read(user(jwt),session(jwt),id));
    }
    @PostMapping({"/api/v1/me/guardian-links/{id}/review", "/api/v1/auth/web/me/guardian-links/{id}/review"})
    ResponseEntity<?> request(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody ReviewInput input,
                              HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).header(HttpHeaders.CACHE_CONTROL,"no-store")
                .body(service.request(user(jwt),session(jwt),id,input.policyVersion(),input.acknowledged(),request.getRemoteAddr()));
    }
    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }
    @ExceptionHandler(GuardianConsentService.ConsentFailure.class)
    ResponseEntity<?> failure(GuardianConsentService.ConsentFailure ex) { return problem(ex.status,ex.code); }
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST,"INVALID_REQUEST"); }
    private static ResponseEntity<?> problem(HttpStatus status,String code) {
        ProblemDetail detail=ProblemDetail.forStatus(status);
        detail.setProperty("code",code);
        var response=ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store");
        if (status==HttpStatus.TOO_MANY_REQUESTS) response.header("Retry-After","600");
        return response.body(detail);
    }
    record ReviewInput(@NotBlank @Size(max=64) String policyVersion,@NotNull Boolean acknowledged) {}
}
