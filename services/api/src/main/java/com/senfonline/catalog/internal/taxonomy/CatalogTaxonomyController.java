package com.senfonline.catalog.internal.taxonomy;

import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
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
@RequestMapping({"/api/v1/me/catalog/categories","/api/v1/auth/web/me/catalog/categories"})
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.catalog.enabled:false}")
class CatalogTaxonomyController {
    private final CatalogTaxonomyService service;
    CatalogTaxonomyController(CatalogTaxonomyService service) { this.service=service; }

    @GetMapping
    ResponseEntity<?> categories(@AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue="en") String locale,@RequestParam(defaultValue="25") int limit,
            @RequestParam(defaultValue="0") int offset) {
        return noStore(service.categories(user(jwt),session(jwt),locale,limit,offset));
    }

    @GetMapping("/{category}/subjects")
    ResponseEntity<?> subjects(@AuthenticationPrincipal Jwt jwt,@PathVariable String category,
            @RequestParam(defaultValue="en") String locale,@RequestParam(defaultValue="25") int limit,
            @RequestParam(defaultValue="0") int offset) {
        return noStore(service.subjects(user(jwt),session(jwt),category,locale,limit,offset));
    }

    private static UUID user(Jwt jwt) { return UUID.fromString(jwt.getSubject()); }
    private static UUID session(Jwt jwt) { return UUID.fromString(jwt.getClaimAsString("sid")); }
    private static ResponseEntity<?> noStore(Object body) {
        return ResponseEntity.ok().header(HttpHeaders.CACHE_CONTROL,"no-store").body(body);
    }
    @ExceptionHandler(CatalogTaxonomyService.CatalogFailure.class)
    ResponseEntity<?> failure(CatalogTaxonomyService.CatalogFailure e) { return problem(e.status,e.code); }
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<?> invalid(Exception ignored) { return problem(HttpStatus.BAD_REQUEST,"INVALID_CATALOG_REQUEST"); }
    private static ResponseEntity<?> problem(HttpStatus status,String code) {
        var problem=ProblemDetail.forStatus(status);
        problem.setProperty("code",code);
        return ResponseEntity.status(status).header(HttpHeaders.CACHE_CONTROL,"no-store").body(problem);
    }
}
