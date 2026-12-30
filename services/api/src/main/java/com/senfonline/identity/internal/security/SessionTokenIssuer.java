package com.senfonline.identity.internal.security;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class SessionTokenIssuer {
    static final long ACCESS_SECONDS = 600;
    private final JwtEncoder encoder;

    SessionTokenIssuer(JwtEncoder encoder) {
        this.encoder = encoder;
    }

    String accessToken(UUID userId, UUID sessionId, Instant familyExpiry) {
        Instant now = Instant.now();
        Instant expiry = now.plusSeconds(ACCESS_SECONDS);
        if (familyExpiry.isBefore(expiry)) expiry = familyExpiry;
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(SessionJwtConfiguration.ISSUER).audience(List.of(SessionJwtConfiguration.AUDIENCE))
                .subject(userId.toString()).issuedAt(now).expiresAt(expiry)
                .id(UUID.randomUUID().toString()).claim("sid", sessionId.toString())
                .claim("kind", "access").build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }
}
