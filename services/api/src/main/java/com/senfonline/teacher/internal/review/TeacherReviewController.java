package com.senfonline.teacher.internal.review;

import com.senfonline.teacher.TeacherApplicationStatus;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping("/api/v1/auth/web/admin/teacher-applications")
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false} && ${senfonline.teacher-applications.enabled:false} && ${senfonline.teacher-review.enabled:false}")
class TeacherReviewController {
    private final TeacherReviewService service;
    TeacherReviewController(TeacherReviewService service) { this.service=service; }

    @GetMapping
    ResponseEntity<?> queue(@AuthenticationPrincipal Jwt jwt,
                            @RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset,
                            @RequestParam(defaultValue="SUBMITTED") TeacherApplicationStatus status) {
        return noStore(service.queue(user(jwt),session(jwt),limit,offset,status));
    }
    @GetMapping("/{id}")
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id) {
        return noStore(service.read(user(jwt),session(jwt),id));
    }
    @PostMapping("/{id}/decision")
    ResponseEntity<?> decide(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,
                             @Valid @RequestBody DecisionInput input,HttpServletRequest request) {
        return noStore(service.decide(user(jwt),session(jwt),id,input.version(),input.mfaCode(),input.decision(),
                input.reason(),request.getRemoteAddr()));
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }
    private static ResponseEntity<?> noStore(Object body) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(body);
    }
    @ExceptionHandler(TeacherReviewService.ReviewFailure.class)
    ResponseEntity<?> failure(TeacherReviewService.ReviewFailure ex) { return problem(ex.status,ex.code); }
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST,"INVALID_REQUEST"); }
    private static ResponseEntity<?> problem(HttpStatus status,String code) {
        ProblemDetail detail=ProblemDetail.forStatus(status);
        detail.setProperty("code",code);
        var response=ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store");
        if (status==HttpStatus.TOO_MANY_REQUESTS) response.header("Retry-After","600");
        return response.body(detail);
    }
    record DecisionInput(@NotNull @PositiveOrZero Long version,@NotNull @Pattern(regexp="[0-9]{6}") String mfaCode,
                         @NotNull TeacherApplicationStatus decision,@NotBlank @Size(max=40) String reason) {
        @Override public String toString() { return "DecisionInput[redacted]"; }
    }
}
