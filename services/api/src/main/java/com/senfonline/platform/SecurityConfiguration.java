package com.senfonline.platform;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
class SecurityConfiguration {
    private static final String[] REGISTRATION_ROUTES = {
            "/api/v1/auth/register", "/api/v1/auth/resend-verification", "/api/v1/auth/verify-email"
    };

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            @Value("${senfonline.registration.enabled:false}") boolean registrationEnabled) throws Exception {
        http.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
        // These public unauthenticated POSTs do not establish a session or accept cookies.
        // Cookie-authenticated endpoints in M1.3 must use CSRF protection.
        if (registrationEnabled) {
            http.csrf(csrf -> csrf.ignoringRequestMatchers(REGISTRATION_ROUTES));
        }
        return http.authorizeHttpRequests(auth -> {
            auth.requestMatchers(HttpMethod.GET, "/api/v1/health", "/actuator/health").permitAll();
            if (registrationEnabled) auth.requestMatchers(HttpMethod.POST, REGISTRATION_ROUTES).permitAll();
            auth.anyRequest().denyAll();
        }).build();
    }
}
