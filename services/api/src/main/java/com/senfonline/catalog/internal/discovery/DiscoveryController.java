package com.senfonline.catalog.internal.discovery;

import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestController
@RequestMapping({"/api/v1/me/discovery","/api/v1/auth/web/me/discovery"})
@ConditionalOnProperty(name="senfonline.discovery.enabled", havingValue="true")
class DiscoveryController {
    private final DiscoveryService service;
    DiscoveryController(DiscoveryService service){this.service=service;}

    @GetMapping("/courses")
    ResponseEntity<?> courses(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="en") String locale,@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String category,@RequestParam(defaultValue="") String subject,
            @RequestParam(defaultValue="") String language,@RequestParam(defaultValue="") String classType,
            @RequestParam(required=false) UUID teacherId,@RequestParam(defaultValue="newest") String sort,
            @RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
        return noStore(service.courses(user(jwt),session(jwt),new DiscoveryService.Filter(locale,q,category,subject,language,classType,teacherId,sort,limit,offset)));
    }

    @GetMapping("/courses/{id}")
    ResponseEntity<?> course(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestParam(defaultValue="en") String locale){
        return noStore(service.course(user(jwt),session(jwt),id,locale));
    }

    @GetMapping("/teachers")
    ResponseEntity<?> teachers(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="en") String locale,@RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="") String category,@RequestParam(defaultValue="") String subject,
            @RequestParam(defaultValue="") String language,@RequestParam(defaultValue="") String classType,
            @RequestParam(defaultValue="25") int limit,@RequestParam(defaultValue="0") int offset){
        return noStore(service.teachers(user(jwt),session(jwt),new DiscoveryService.Filter(locale,q,category,subject,language,classType,null,"title",limit,offset)));
    }

    @GetMapping("/teachers/{id}")
    ResponseEntity<?> teacher(@AuthenticationPrincipal Jwt jwt,@PathVariable UUID id,@RequestParam(defaultValue="en") String locale){
        return noStore(service.teacher(user(jwt),session(jwt),id,locale));
    }

    private static UUID user(Jwt jwt){return UUID.fromString(jwt.getSubject());}
    private static UUID session(Jwt jwt){return UUID.fromString(jwt.getClaimAsString("sid"));}
    private static ResponseEntity<?> noStore(Object body){return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(body);}
    @ExceptionHandler(DiscoveryService.Failure.class)
    ResponseEntity<?> failure(DiscoveryService.Failure e){return problem(e.status,e.code);}
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<?> invalid(Exception ignored){return problem(HttpStatus.BAD_REQUEST,"INVALID_DISCOVERY_REQUEST");}
    private static ResponseEntity<?> problem(HttpStatus status,String code){
        var problem=ProblemDetail.forStatus(status);problem.setProperty("code",code);
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store").body(problem);
    }
}
