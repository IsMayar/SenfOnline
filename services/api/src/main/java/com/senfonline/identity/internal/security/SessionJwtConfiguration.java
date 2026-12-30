package com.senfonline.identity.internal.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class SessionJwtConfiguration {
    static final String AUDIENCE = "senfonline-api";
    static final String ISSUER = "senfonline";

    @Bean
    SecretKey sessionSigningKey(@Value("${senfonline.sessions.signing-key:}") String encoded) {
        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(encoded);
        } catch (IllegalArgumentException ignored) {
            throw new IllegalStateException("Session signing key must be valid base64");
        }
        if (bytes.length < 32) throw new IllegalStateException("Session signing key must have at least 32 random bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    JwtEncoder sessionJwtEncoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean
    JwtDecoder sessionJwtDecoder(SecretKey key, JdbcTemplate jdbc, StaffMfa staffMfa) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        OAuth2TokenValidator<Jwt> sessionValidator = jwt -> {
            try {
                if (jwt.getAudience() == null || !jwt.getAudience().contains(AUDIENCE)
                        || jwt.getExpiresAt() == null || !jwt.getExpiresAt().isAfter(Instant.now())
                        || jwt.getIssuedAt() == null || jwt.getIssuedAt().isAfter(Instant.now().plusSeconds(5))
                        || !"access".equals(jwt.getClaimAsString("kind"))) return invalid();
                UUID userId = UUID.fromString(jwt.getSubject());
                UUID sessionId = UUID.fromString(jwt.getClaimAsString("sid"));
                List<SessionBinding> current = jdbc.query("""
                        SELECT s.mfa_factor_id FROM auth_sessions s JOIN users u ON u.id = s.user_id
                        WHERE s.id = ? AND s.user_id = ? AND s.revoked_at IS NULL
                          AND s.expires_at > CURRENT_TIMESTAMP
                          AND u.status = 'ACTIVE' AND u.email_verified_at IS NOT NULL
                        """, (rs, row) -> new SessionBinding(rs.getObject(1, UUID.class)), sessionId, userId);
                return current.size() == 1 && staffMfa.permitsSession(userId, current.getFirst().factor())
                        ? OAuth2TokenValidatorResult.success() : invalid();
            } catch (RuntimeException ex) {
                return invalid();
            }
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(ISSUER), sessionValidator));
        return decoder;
    }

    private record SessionBinding(UUID factor) {}

    private static OAuth2TokenValidatorResult invalid() {
        return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Invalid or expired session", null));
    }
}
