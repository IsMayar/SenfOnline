package com.senfonline.identity.internal.registration;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;

@Component
@ConditionalOnExpression("${senfonline.registration.enabled:false} || ${senfonline.sessions.enabled:false}")
public class RegistrationRateLimiter {
    private final JdbcTemplate jdbc;

    RegistrationRateLimiter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Scheduled(initialDelay = 3600000, fixedDelay = 3600000)
    void removeOldBuckets() {
        jdbc.update("""
                DELETE FROM registration_rate_limits WHERE (scope, subject_hash, window_start) IN
                (SELECT scope, subject_hash, window_start FROM registration_rate_limits
                WHERE window_start < CURRENT_TIMESTAMP - INTERVAL '2 days' LIMIT 5000)
                """);
    }

    public boolean allow(String scope, String subject, int limit, int windowSeconds) {
        long seconds = Instant.now().getEpochSecond();
        OffsetDateTime window = Instant.ofEpochSecond(seconds - Math.floorMod(seconds, windowSeconds))
                .atOffset(ZoneOffset.UTC);
        return !jdbc.query("""
                INSERT INTO registration_rate_limits (scope, subject_hash, window_start, hits)
                VALUES (?, ?, ?, 1)
                ON CONFLICT (scope, subject_hash, window_start) DO UPDATE
                SET hits = registration_rate_limits.hits + 1
                WHERE registration_rate_limits.hits < ?
                RETURNING hits
                """, (rs, row) -> rs.getInt(1), scope, VerificationTokens.digest(subject), window, limit).isEmpty();
    }
}
