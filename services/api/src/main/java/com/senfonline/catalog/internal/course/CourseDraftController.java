package com.senfonline.catalog.internal.course;

import com.senfonline.catalog.CourseClassType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping({"/api/v1/me/courses","/api/v1/auth/web/me/courses"})
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.catalog.enabled:false} && ${senfonline.teacher-activation.enabled:false} && ${senfonline.course-management.enabled:false}")
class CourseDraftController {
    private final CourseDraftService service;
    CourseDraftController(CourseDraftService service){this.service=service;}

    @GetMapping
    ResponseEntity<?> list(@AuthenticationPrincipal Jwt jwt,@RequestParam(defaultValue="25") int limit,
                           @RequestParam(defaultValue="0") int offset){
        return noStore(HttpStatus.OK,service.list(user(jwt),session(jwt),limit,offset));
    }
    @GetMapping("/{id}")
    ResponseEntity<?> read(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id){
        return noStore(HttpStatus.OK,service.read(user(jwt),session(jwt),id));
    }
    @PostMapping
    ResponseEntity<?> create(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody DraftRequest input,HttpServletRequest request){
        if(input.version()!=null)return problem(HttpStatus.BAD_REQUEST,"INVALID_COURSE_DRAFT");
        return noStore(HttpStatus.CREATED,service.create(user(jwt),session(jwt),request.getRemoteAddr(),input.toInput()));
    }
    @PutMapping("/{id}")
    ResponseEntity<?> update(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody DraftRequest input,HttpServletRequest request){
        if(input.version()==null)return problem(HttpStatus.BAD_REQUEST,"INVALID_COURSE_DRAFT");
        return noStore(HttpStatus.OK,service.update(user(jwt),session(jwt),request.getRemoteAddr(),id,input.version(),input.toInput()));
    }
    @PostMapping("/{id}/discard")
    ResponseEntity<?> discard(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@Valid @RequestBody VersionRequest input,HttpServletRequest request){
        service.discard(user(jwt),session(jwt),request.getRemoteAddr(),id,input.version());
        return ResponseEntity.noContent().header(HttpHeaders.CACHE_CONTROL,"no-store").build();
    }

    private static UUID user(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    private static UUID session(Jwt jwt){return UUID.fromString(jwt.getClaimAsString("sid"));}
    private static ResponseEntity<?> noStore(HttpStatus status,Object body){
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store").body(body);
    }
    @ExceptionHandler(CourseDraftService.CourseFailure.class)
    ResponseEntity<?> failure(CourseDraftService.CourseFailure e){return problem(e.status,e.code);}
    @ExceptionHandler({MethodArgumentNotValidException.class,HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class,DataIntegrityViolationException.class})
    ResponseEntity<?> invalid(Exception ignored){return problem(HttpStatus.BAD_REQUEST,"INVALID_COURSE_DRAFT");}
    private static ResponseEntity<?> problem(HttpStatus status,String code){
        var detail=ProblemDetail.forStatus(status);detail.setProperty("code",code);
        var response=ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store");
        if(status==HttpStatus.TOO_MANY_REQUESTS)response.header("Retry-After","600");
        return response.body(detail);
    }

    record VersionRequest(@NotNull @Min(0) Long version){}
    record DraftRequest(@Min(0) Long version,@NotBlank @Size(max=160) String title,@Size(max=4000) String description,
            @NotBlank @Size(max=64) String categoryCode,@NotBlank @Size(max=64) String subjectCode,
            @NotNull CourseClassType classType,@NotNull Integer capacity,
            @NotNull @Size(min=1,max=20) List<@NotBlank @Size(max=120) String> languages,
            @NotNull @Size(max=20) List<@NotBlank @Size(max=400) String> learningObjectives){
        CourseDraftService.Input toInput(){
            return new CourseDraftService.Input(title,description,categoryCode,subjectCode,classType,capacity,languages,learningObjectives);
        }
        @Override public String toString(){return "CourseDraftRequest[redacted]";}
    }
}
