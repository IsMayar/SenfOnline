package com.senfonline.platform;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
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

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            @Value("${senfonline.registration.enabled:false}") boolean registrationEnabled,
            @Value("${senfonline.sessions.enabled:false}") boolean sessionsEnabled,
            @Value("${senfonline.sessions.web-origin:}") String webOrigin,
            ObjectProvider<JwtDecoder> decoder) throws Exception {
        http.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        // Avoid servlet error dispatch replacing a CSRF/origin 403 with a bearer-auth 401.
        http.exceptionHandling(exceptions -> exceptions.accessDeniedHandler((request, response, denied) -> {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            response.setContentType("application/problem+json");
            response.getWriter().write("{\"status\":403,\"title\":\"Forbidden\"}");
        }));
        if (registrationEnabled) http.csrf(csrf -> csrf.ignoringRequestMatchers(REGISTRATION_ROUTES));
        if (sessionsEnabled) {
            validateOrigin(webOrigin);
            CookieCsrfTokenRepository csrfRepository = new CookieCsrfTokenRepository();
            csrfRepository.setCookieName("__Host-senf-csrf");
            csrfRepository.setCookieCustomizer(cookie -> cookie.path("/").secure(true).httpOnly(true).sameSite("Strict"));
            http.csrf(csrf -> csrf.csrfTokenRepository(csrfRepository).ignoringRequestMatchers(MOBILE_ROUTES));
            http.addFilterBefore(new WebOriginFilter(webOrigin), CsrfFilter.class);
            DefaultBearerTokenResolver bearer = new DefaultBearerTokenResolver();
            http.oauth2ResourceServer(oauth -> oauth.bearerTokenResolver(request -> {
                // Credential transport is route-specific: mobile Authorization header or web access cookie.
                if ("/api/v1/me".equals(request.getServletPath())) return bearer.resolve(request);
                if ("/api/v1/auth/web/me".equals(request.getServletPath())) {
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
            if (sessionsEnabled) {
                auth.requestMatchers(HttpMethod.POST, MOBILE_ROUTES).permitAll();
                auth.requestMatchers(HttpMethod.POST, WEB_ROUTES).permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/auth/web/csrf").permitAll();
                auth.requestMatchers(HttpMethod.GET, "/api/v1/me", "/api/v1/auth/web/me").authenticated();
            }
            auth.anyRequest().denyAll();
        }).build();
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

        private WebOriginFilter(String origin) { this.origin = origin; }

        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                FilterChain chain) throws ServletException, IOException {
            if ("POST".equals(request.getMethod()) && Set.of(WEB_ROUTES).contains(request.getServletPath())
                    && !origin.equals(request.getHeader("Origin"))) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                return;
            }
            chain.doFilter(request, response);
        }
    }
}
