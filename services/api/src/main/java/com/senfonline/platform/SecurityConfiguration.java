package com.senfonline.platform;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
class SecurityConfiguration {
    private static final String[] REGISTRATION_ROUTES = {
            "/api/v1/auth/register", "/api/v1/auth/resend-verification", "/api/v1/auth/verify-email"
    };
    private static final String[] MOBILE_ROUTES = {
            "/api/v1/auth/login", "/api/v1/auth/refresh", "/api/v1/auth/logout"
    };
    private static final String[] WEB_ROUTES = {
            "/api/v1/auth/web/login", "/api/v1/auth/web/refresh", "/api/v1/auth/web/logout"
    };

    private static final String[] RECOVERY_ROUTES = {
            "/api/v1/auth/password/forgot", "/api/v1/auth/password/verify-reset-token", "/api/v1/auth/password/reset"
    };

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            @Value("${senfonline.registration.enabled:false}") boolean registrationEnabled,
            @Value("${senfonline.sessions.enabled:false}") boolean sessionsEnabled,
            @Value("${senfonline.recovery.enabled:false}") boolean recoveryEnabled,
            @Value("${senfonline.sessions.web-origin:}") String webOrigin,
            @Value("${senfonline.staff-mfa.enabled:false}") boolean staffMfaEnabled,
            @Value("${senfonline.admin-accounts.enabled:false}") boolean adminAccountsEnabled,
            @Value("${senfonline.guardian-safety.enabled:false}") boolean guardianSafetyEnabled,
            @Value("${senfonline.guardian-review.enabled:false}") boolean guardianReviewEnabled,
            @Value("${senfonline.teacher-applications.enabled:false}") boolean teacherApplicationsEnabled,
            @Value("${senfonline.teacher-review.enabled:false}") boolean teacherReviewEnabled,
            @Value("${senfonline.teacher-activation.enabled:false}") boolean teacherActivationEnabled,
            @Value("${senfonline.catalog.enabled:false}") boolean catalogEnabled,
            @Value("${senfonline.course-management.enabled:false}") boolean courseManagementEnabled,
            @Value("${senfonline.course-review.enabled:false}") boolean courseReviewEnabled,
            @Value("${senfonline.discovery.enabled:false}") boolean discoveryEnabled,
            ObjectProvider<JwtDecoder> decoder) throws Exception {
        http.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        // Avoid servlet error dispatch replacing a CSRF/origin 403 with a bearer-auth 401.
        http.exceptionHandling(exceptions -> exceptions.accessDeniedHandler((request, response, denied) -> {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType("application/problem+json");
            response.getWriter().write("{\"status\":403,\"title\":\"Forbidden\"}");
        }));
        if (discoveryEnabled && !courseReviewEnabled) {
            throw new IllegalStateException("Discovery requires staged course review");
        }
        if (courseReviewEnabled && (!courseManagementEnabled || !teacherReviewEnabled)) {
            throw new IllegalStateException("Course review requires course management and staff review");
        }
        if (courseManagementEnabled && (!catalogEnabled || !teacherActivationEnabled || !sessionsEnabled)) {
            throw new IllegalStateException("Course drafts require catalog and teacher activation");
        }
        if (catalogEnabled && !sessionsEnabled) {
            throw new IllegalStateException("Protected catalog requires session authentication");
        }
        if (teacherActivationEnabled && !teacherReviewEnabled) {
            throw new IllegalStateException("Teacher activation requires the MFA-protected teacher review workflow");
        }
        if (teacherReviewEnabled && (!teacherApplicationsEnabled || !sessionsEnabled || !staffMfaEnabled || !adminAccountsEnabled)) {
            throw new IllegalStateException("Teacher review requires teacher applications and MFA-protected admin accounts");
        }
        if (teacherApplicationsEnabled && !sessionsEnabled) {
            throw new IllegalStateException("Teacher applications require session authentication");
        }
        if (guardianReviewEnabled && (!guardianSafetyEnabled || !adminAccountsEnabled || !sessionsEnabled || !staffMfaEnabled)) {
            throw new IllegalStateException("Guardian review requires guardian safety and MFA-protected admin accounts");
        }
        if (guardianSafetyEnabled && !sessionsEnabled) {
            throw new IllegalStateException("Guardian safety requires session authentication");
        }
        if (adminAccountsEnabled && (!sessionsEnabled || !staffMfaEnabled)) {
            throw new IllegalStateException("Admin accounts require session authentication and staff MFA");
        }
        if (recoveryEnabled && (!registrationEnabled || !sessionsEnabled)) {
            throw new IllegalStateException("Password recovery requires registration and session authentication");
        }
        if (recoveryEnabled) http.csrf(csrf -> csrf.ignoringRequestMatchers(RECOVERY_ROUTES));
        if (registrationEnabled) http.csrf(csrf -> csrf.ignoringRequestMatchers(REGISTRATION_ROUTES));
        if (sessionsEnabled) {
            validateOrigin(webOrigin);
            CookieCsrfTokenRepository csrfRepository = new CookieCsrfTokenRepository();
            csrfRepository.setCookieName("__Host-senf-csrf");
            csrfRepository.setCookieCustomizer(cookie -> cookie.path("/").secure(true).httpOnly(true).sameSite("Strict"));
            XorCsrfTokenRequestAttributeHandler csrfHandler = new XorCsrfTokenRequestAttributeHandler();
            http.csrf(csrf -> csrf.csrfTokenRepository(csrfRepository).csrfTokenRequestHandler(csrfHandler).ignoringRequestMatchers(MOBILE_ROUTES)
                    .ignoringRequestMatchers("/api/v1/me/password", "/api/v1/me/sessions/*", "/api/v1/me/profile",
                            "/api/v1/me/age-band", "/api/v1/me/guardian-pairing",
                            "/api/v1/me/guardian-claims", "/api/v1/me/guardian-links/*",
                            "/api/v1/me/guardian-links/*/review", "/api/v1/me/teacher-application",
                            "/api/v1/me/teacher-application/submit", "/api/v1/me/teacher-application/withdraw",
                            "/api/v1/me/courses", "/api/v1/me/courses/*", "/api/v1/me/courses/*/discard", "/api/v1/me/courses/*/submit"));
            http.addFilterBefore(new WebOriginFilter(webOrigin, csrfRepository, csrfHandler), CsrfFilter.class);
            DefaultBearerTokenResolver bearer = new DefaultBearerTokenResolver();
            http.oauth2ResourceServer(oauth -> oauth.bearerTokenResolver(request -> {
                // Credential transport is route-specific: mobile Authorization header or web access cookie.
                if (isAccountPath(request.getServletPath(), "/api/v1/me")) return bearer.resolve(request);
                if (isAccountPath(request.getServletPath(), "/api/v1/auth/web/me")
                        || (adminAccountsEnabled && isAdminPath(request.getServletPath()))
                        || (guardianReviewEnabled && isGuardianReviewPath(request.getServletPath()))
                        || (teacherReviewEnabled && isTeacherReviewPath(request.getServletPath()))
                        || (courseReviewEnabled && isCourseReviewPath(request.getServletPath()))
                        || (teacherActivationEnabled && isTeacherActivationPath(request.getServletPath()))) {
                    Cookie[] cookies = request.getCookies();
                    if (cookies != null) {
                        for (Cookie cookie : cookies) {
                            if ("__Host-senf-access".equals(cookie.getName())) return cookie.getValue();
                        }
                    }
                }
                return null;
            }).jwt(jwt -> jwt.decoder(decoder.getObject())));
        }
        return http.authorizeHttpRequests(auth -> {
            auth.requestMatchers(HttpMethod.GET, "/api/v1/health", "/actuator/health").permitAll();
            if (registrationEnabled) auth.requestMatchers(HttpMethod.POST, REGISTRATION_ROUTES).permitAll();
            if (recoveryEnabled) auth.requestMatchers(HttpMethod.POST, RECOVERY_ROUTES).permitAll();
            if (sessionsEnabled) {
                auth.requestMatchers(HttpMethod.POST, MOBILE_ROUTES).permitAll();
                auth.requestMatchers(HttpMethod.POST, WEB_ROUTES).permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/web/csrf").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me", "/api/v1/auth/web/me",
                        "/api/v1/me/sessions", "/api/v1/auth/web/me/sessions",
                        "/api/v1/me/profile", "/api/v1/auth/web/me/profile",
                        "/api/v1/me/permissions", "/api/v1/auth/web/me/permissions").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/me/profile", "/api/v1/auth/web/me/profile").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/password",
                        "/api/v1/auth/web/me/password").authenticated();
                auth.requestMatchers(HttpMethod.DELETE, "/api/v1/me/sessions/*",
                        "/api/v1/auth/web/me/sessions/*").authenticated();
            }
            if (courseReviewEnabled) {
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/courses/*/submit",
                        "/api/v1/auth/web/me/courses/*/submit", "/api/v1/auth/web/admin/courses/*/decision").authenticated();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/web/admin/courses", "/api/v1/auth/web/admin/courses/*").authenticated();
            }
            if (courseManagementEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/courses", "/api/v1/me/courses/*",
                        "/api/v1/auth/web/me/courses", "/api/v1/auth/web/me/courses/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/courses", "/api/v1/me/courses/*/discard",
                        "/api/v1/auth/web/me/courses", "/api/v1/auth/web/me/courses/*/discard").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/me/courses/*", "/api/v1/auth/web/me/courses/*").authenticated();
            }
            if (discoveryEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/discovery/courses", "/api/v1/me/discovery/courses/*",
                        "/api/v1/me/discovery/teachers", "/api/v1/me/discovery/teachers/*",
                        "/api/v1/auth/web/me/discovery/courses", "/api/v1/auth/web/me/discovery/courses/*",
                        "/api/v1/auth/web/me/discovery/teachers", "/api/v1/auth/web/me/discovery/teachers/*").authenticated();
            }
            if (catalogEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/catalog/categories",
                        "/api/v1/me/catalog/categories/*/subjects", "/api/v1/auth/web/me/catalog/categories",
                        "/api/v1/auth/web/me/catalog/categories/*/subjects").authenticated();
            }
            if (teacherApplicationsEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/teacher-application",
                        "/api/v1/auth/web/me/teacher-application").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/me/teacher-application",
                        "/api/v1/auth/web/me/teacher-application").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/teacher-application",
                        "/api/v1/auth/web/me/teacher-application", "/api/v1/me/teacher-application/submit",
                        "/api/v1/auth/web/me/teacher-application/submit", "/api/v1/me/teacher-application/withdraw",
                        "/api/v1/auth/web/me/teacher-application/withdraw").authenticated();
            }
            if (guardianSafetyEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/safety", "/api/v1/auth/web/me/safety",
                        "/api/v1/me/guardian-links", "/api/v1/auth/web/me/guardian-links").authenticated();
                auth.requestMatchers(HttpMethod.PUT, "/api/v1/me/age-band", "/api/v1/auth/web/me/age-band").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/guardian-pairing", "/api/v1/auth/web/me/guardian-pairing",
                        "/api/v1/me/guardian-claims", "/api/v1/auth/web/me/guardian-claims").authenticated();
                auth.requestMatchers(HttpMethod.DELETE, "/api/v1/me/guardian-pairing", "/api/v1/auth/web/me/guardian-pairing",
                        "/api/v1/me/guardian-links/*", "/api/v1/auth/web/me/guardian-links/*").authenticated();
            }
            if (guardianReviewEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/guardian-links/*/review",
                        "/api/v1/auth/web/me/guardian-links/*/review", "/api/v1/auth/web/admin/guardian-reviews/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/me/guardian-links/*/review",
                        "/api/v1/auth/web/me/guardian-links/*/review", "/api/v1/auth/web/admin/guardian-reviews/*/decision").authenticated();
            }
            if (teacherActivationEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me/teacher-profile", "/api/v1/auth/web/me/teacher-profile",
                        "/api/v1/auth/web/admin/teacher-activations/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/web/admin/teacher-activations/*/activate",
                        "/api/v1/auth/web/admin/teacher-activations/*/revoke").authenticated();
            }
            if (teacherReviewEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/web/admin/teacher-applications",
                        "/api/v1/auth/web/admin/teacher-applications/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/web/admin/teacher-applications/*/decision").authenticated();
            }
            if (adminAccountsEnabled) {
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/web/admin/accounts/*").authenticated();
                auth.requestMatchers(HttpMethod.POST, "/api/v1/auth/web/admin/accounts/*/suspend",
                        "/api/v1/auth/web/admin/accounts/*/reinstate", "/api/v1/auth/web/admin/accounts/*/grant-role",
                        "/api/v1/auth/web/admin/accounts/*/remove-role").authenticated();
            }
            auth.anyRequest().denyAll();
        }).build();
    }

    private static boolean isAccountPath(String path, String root) {
        return path.equals(root) || path.equals(root + "/password") || path.equals(root + "/sessions")
                || path.equals(root + "/profile") || path.equals(root + "/permissions")
                || path.startsWith(root + "/sessions/") || path.equals(root + "/safety")
                || path.equals(root + "/age-band") || path.equals(root + "/guardian-pairing")
                || path.equals(root + "/guardian-claims") || path.equals(root + "/guardian-links")
                || path.startsWith(root + "/guardian-links/") || path.equals(root + "/teacher-application")
                || path.equals(root + "/teacher-application/submit") || path.equals(root + "/teacher-application/withdraw")
                || path.equals(root + "/teacher-profile")
                || path.equals(root + "/courses")
                || path.matches(java.util.regex.Pattern.quote(root) + "/courses/[^/]+(/discard|/submit)?")
                || path.matches(java.util.regex.Pattern.quote(root) + "/discovery/(courses|teachers)(/[^/]+)?")
                || path.equals(root + "/catalog/categories")
                || path.matches(java.util.regex.Pattern.quote(root) + "/catalog/categories/[^/]+/subjects");
    }

    private static boolean isCourseReviewPath(String path) {
        return path.equals("/api/v1/auth/web/admin/courses") || path.startsWith("/api/v1/auth/web/admin/courses/");
    }

    private static boolean isTeacherActivationPath(String path) {
        return path.startsWith("/api/v1/auth/web/admin/teacher-activations/");
    }

    private static boolean isTeacherReviewPath(String path) {
        return path.equals("/api/v1/auth/web/admin/teacher-applications")
                || path.startsWith("/api/v1/auth/web/admin/teacher-applications/");
    }

    private static boolean isGuardianReviewPath(String path) {
        return path.startsWith("/api/v1/auth/web/admin/guardian-reviews/");
    }

    private static boolean isAdminPath(String path) {
        return path.startsWith("/api/v1/auth/web/admin/accounts/");
    }

    private static void validateOrigin(String value) {
        try {
            URI uri = URI.create(value);
            if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null
                    || uri.getQuery() != null || uri.getFragment() != null
                    || !uri.getPath().isEmpty()) throw new IllegalArgumentException();
        } catch (RuntimeException invalid) {
            throw new IllegalStateException("Sessions require an explicit HTTPS web origin");
        }
    }

    private static final class WebOriginFilter extends OncePerRequestFilter {
        private final String origin;

        private final CookieCsrfTokenRepository csrfRepository;
        private final XorCsrfTokenRequestAttributeHandler csrfHandler;

        private WebOriginFilter(String origin, CookieCsrfTokenRepository csrfRepository,
                                XorCsrfTokenRequestAttributeHandler csrfHandler) {
            this.origin = origin;
            this.csrfRepository = csrfRepository;
            this.csrfHandler = csrfHandler;
        }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                FilterChain chain) throws ServletException, IOException {
            boolean mutation = !Set.of("GET", "HEAD", "OPTIONS", "TRACE").contains(request.getMethod());
            boolean webRoute = Set.of(WEB_ROUTES).contains(request.getServletPath())
                    || isAccountPath(request.getServletPath(), "/api/v1/auth/web/me")
                    || isAdminPath(request.getServletPath()) || isGuardianReviewPath(request.getServletPath())
                    || isTeacherReviewPath(request.getServletPath()) || isTeacherActivationPath(request.getServletPath())
                    || isCourseReviewPath(request.getServletPath());
            // The resource-server config exempts bearer-token requests from its CSRF filter.
            // Our resolver also accepts the web access cookie, so enforce browser CSRF independently.
            if (mutation && webRoute) {
                CsrfToken expected = csrfRepository.loadToken(request);
                String actual = expected == null || request.getHeader(expected.getHeaderName()) == null
                        ? null : csrfHandler.resolveCsrfTokenValue(request, expected);
                if (!origin.equals(request.getHeader("Origin")) || actual == null
                        || !MessageDigest.isEqual(expected.getToken().getBytes(StandardCharsets.UTF_8),
                                actual.getBytes(StandardCharsets.UTF_8))) {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setHeader("Cache-Control", "no-store");
                    return;
                }
            }
            chain.doFilter(request, response);
        }
    }
}
