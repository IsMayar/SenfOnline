package com.senfonline.teacher.internal.application;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.dao.DataIntegrityViolationException;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping({"/api/v1/me/teacher-application", "/api/v1/auth/web/me/teacher-application"})
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.teacher-applications.enabled:false}")
class TeacherApplicationController {
    private final TeacherApplicationService service;
    TeacherApplicationController(TeacherApplicationService service) { this.service = service; }

    @GetMapping
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt) {
        return noStore(HttpStatus.OK, service.read(user(jwt), session(jwt)));
    }
    @PostMapping
    ResponseEntity<?> create(@AuthenticationPrincipal Jwt jwt, HttpServletRequest request) {
        return noStore(HttpStatus.CREATED, service.create(user(jwt), session(jwt), request.getRemoteAddr()));
    }
    @PutMapping
    ResponseEntity<?> save(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DraftRequest input, HttpServletRequest request) {
        return noStore(HttpStatus.OK, service.update(user(jwt), session(jwt), request.getRemoteAddr(),
                new TeacherApplicationService.DraftInput(input.version(), input.headline(), input.biography(),
                        input.qualificationsSummary(), input.yearsExperience(), input.subjects(), input.languages())));
    }
    @PostMapping("/submit")
    ResponseEntity<?> submit(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody VersionRequest input, HttpServletRequest request) {
        return noStore(HttpStatus.OK, service.transition(user(jwt), session(jwt), request.getRemoteAddr(),
                input.version(), com.senfonline.teacher.TeacherApplicationStatus.SUBMITTED));
    }
    @PostMapping("/withdraw")
    ResponseEntity<?> withdraw(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody VersionRequest input, HttpServletRequest request) {
        return noStore(HttpStatus.OK, service.transition(user(jwt), session(jwt), request.getRemoteAddr(),
                input.version(), com.senfonline.teacher.TeacherApplicationStatus.WITHDRAWN));
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }
    private static ResponseEntity<?> noStore(HttpStatus status, Object body) {
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store").body(body);
    }
    @ExceptionHandler(TeacherApplicationService.ApplicationFailure.class)
    ResponseEntity<?> failure(TeacherApplicationService.ApplicationFailure ex) { return problem(ex.status, ex.code); }
    @ExceptionHandler({MethodArgumentNotValidException.class, HttpMessageNotReadableException.class, DataIntegrityViolationException.class})
    ResponseEntity<?> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST, "INVALID_APPLICATION"); }
    private static ResponseEntity<?> problem(HttpStatus status, String code) {
        var detail = ProblemDetail.forStatus(status);
        detail.setProperty("code", code);
        var response = ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL, "no-store");
        if (status == HttpStatus.TOO_MANY_REQUESTS) response.header("Retry-After", "600");
        return response.body(detail);
    }

    record VersionRequest(@NotNull @Min(0) Long version) {}
    record DraftRequest(@NotNull @Min(0) Long version, @Size(max=160) String headline,
                        @Size(max=2000) String biography, @Size(max=2000) String qualificationsSummary,
                        @Min(0) @Max(80) Integer yearsExperience,
                        @NotNull @Size(max=20) List<@NotNull @Size(max=120) String> subjects,
                        @NotNull @Size(max=20) List<@NotNull @Size(max=120) String> languages) {
        @Override public String toString() { return "DraftRequest[redacted]"; }
    }
}
