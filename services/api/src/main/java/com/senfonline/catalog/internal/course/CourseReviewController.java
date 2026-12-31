package com.senfonline.catalog.internal.course;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@ConditionalOnExpression("${senfonline.course-management.enabled:false} && ${senfonline.course-review.enabled:false} && ${senfonline.teacher-review.enabled:false}")
class CourseReviewController {
    private static final String ADMIN="/api/v1/auth/web/admin/courses";
    private final CourseReviewService service;
    CourseReviewController(CourseReviewService service){this.service=service;}

    @PostMapping({"/api/v1/me/courses/{id}/submit","/api/v1/auth/web/me/courses/{id}/submit"})
    ResponseEntity<?> submit(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,
                             @Valid @RequestBody VersionRequest input,HttpServletRequest request){
        return noStore(service.submit(user(jwt),session(jwt),id,input.version(),request.getRemoteAddr()));
    }
    @GetMapping(ADMIN)
    ResponseEntity<?> queue(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="SUBMITTED") String status,
                            @RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
        return noStore(service.queue(user(jwt),session(jwt),status,limit,offset));
    }
    @GetMapping(ADMIN+"/{id}")
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){
        return noStore(service.read(user(jwt),session(jwt),id));
    }
    @PostMapping(ADMIN+"/{id}/decision")
    ResponseEntity<?> decide(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,
                             @Valid @RequestBody DecisionRequest input,HttpServletRequest request){
        return noStore(service.decide(user(jwt),session(jwt),id,input.version(),input.decision(),input.reason(),input.mfaCode(),request.getRemoteAddr()));
    }
    private static UUID user(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    private static UUID session(Jwt jwt){return UUID.fromString(jwt.getClaimAsString("sid"));}
    private static ResponseEntity<?> noStore(Object body){return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(body);}
    @ExceptionHandler(CourseDraftService.CourseFailure.class)
    ResponseEntity<?> failure(CourseDraftService.CourseFailure e){return problem(e.status,e.code);}
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> invalid(Exception ignored){return problem(HttpStatus.BAD_REQUEST,"INVALID_REQUEST");}
    private static ResponseEntity<?> problem(HttpStatus status,String code){
        var detail=ProblemDetail.forStatus(status);detail.setProperty("code",code);
        var response=ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store");
        if(status==HttpStatus.TOO_MANY_REQUESTS)response.header("Retry-After","600");
        return response.body(detail);
    }
    record VersionRequest(@NotNull @Min(0) Long version){}
    record DecisionRequest(@NotNull @Min(0) Long version,@NotBlank @Size(max=24) String decision,
                           @NotBlank @Size(max=40) String reason,@NotNull @Pattern(regexp="[0-9]{6}") String mfaCode){
        @Override public String toString(){return "CourseDecisionRequest[redacted]";}
    }
}
