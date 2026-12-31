package com.senfonline.identity.internal.registration;

import com.senfonline.identity.internal.audit.SecurityAudit;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.registration.enabled:false} && ${senfonline.sessions.enabled:false} && ${senfonline.recovery.enabled:false}")
class PasswordRecoveryService {
    private static final Logger LOG = LoggerFactory.getLogger(PasswordRecoveryService.class);
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final RegistrationRateLimiter limiter;
    private final RegistrationMailer mailer;
    private final TaskExecutor executor;
    private final SecurityAudit audit;
    private final Argon2PasswordEncoder encoder = new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);

    PasswordRecoveryService(JdbcTemplate jdbc, TransactionTemplate tx, RegistrationRateLimiter limiter,
            RegistrationMailer mailer, @Qualifier("registrationEmailExecutor") TaskExecutor executor, SecurityAudit audit) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.limiter = limiter;
        this.mailer = mailer;
        this.executor = executor;
        this.audit = audit;
    }

    void forgot(String rawEmail, String source) {
        throttle("forgot-source", source, 20);
        String email = RegistrationInput.canonicalize(rawEmail);
        if (!limiter.allow("password-reset-address", email, 3, 3600)) return;
        String token = tx.execute(status -> {
            List<UUID> ids = jdbc.query("""
                    SELECT id FROM users WHERE email_normalized = ? AND status = 'ACTIVE'
                      AND email_verified_at IS NOT NULL FOR UPDATE
                    """, (rs, row) -> rs.getObject(1, UUID.class), email);
            if (ids.isEmpty()) return null;
            UUID id = ids.getFirst();
            jdbc.update("""
                    UPDATE verification_tokens SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND purpose = 'RESET_PASSWORD'
                      AND used_at IS NULL AND invalidated_at IS NULL
                    """, id);
            String rawToken = VerificationTokens.generate();
            jdbc.update("""
                    INSERT INTO verification_tokens (id, user_id, purpose, token_hash, expires_at)
                    VALUES (?, ?, 'RESET_PASSWORD', ?, CURRENT_TIMESTAMP + INTERVAL '15 minutes')
                    """, UUID.randomUUID(), id, VerificationTokens.digest(rawToken));
            return rawToken;
        });
        if (token != null) deliver(() -> mailer.sendPasswordReset(email, token));
    }

    // A UX preflight only: neither consumes the token nor grants a session.
    // Final reset independently revalidates eligibility and consumes atomically.
    boolean verifyResetToken(String token, String source) {
        throttle("reset-source", source, 30);
        if (!VerificationTokens.validFormat(token)) return false;
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM verification_tokens t JOIN users u ON u.id = t.user_id
                    WHERE t.token_hash = ? AND t.purpose = 'RESET_PASSWORD'
                      AND t.used_at IS NULL AND t.invalidated_at IS NULL
                      AND t.expires_at > CURRENT_TIMESTAMP AND u.status = 'ACTIVE'
                      AND u.email_verified_at IS NOT NULL
                )
                """, Boolean.class, VerificationTokens.digest(token)));
    }

    boolean reset(String token, String newPassword, String source) {
        throttle("reset-source", source, 30);
        if (!VerificationTokens.validFormat(token) || !validPassword(newPassword)) return false;
        String digest = VerificationTokens.digest(token);
        List<UUID> candidates = jdbc.query("""
                SELECT user_id FROM verification_tokens WHERE token_hash = ? AND purpose = 'RESET_PASSWORD'
                  AND used_at IS NULL AND invalidated_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                """, (rs, row) -> rs.getObject(1, UUID.class), digest);
        if (candidates.isEmpty()) return false;
        // Do the costly hash outside the transaction; the token and eligibility are checked again under lock.
        String hash = encoder.encode(newPassword);
        UUID id = candidates.getFirst();
        String email = tx.execute(status -> {
            List<String> active = jdbc.query("""
                    SELECT email_normalized FROM users WHERE id = ? AND status = 'ACTIVE'
                      AND email_verified_at IS NOT NULL FOR UPDATE
                    """, (rs, row) -> rs.getString(1), id);
            if (active.isEmpty()) return null;
            int consumed = jdbc.update("""
                    UPDATE verification_tokens SET used_at = CURRENT_TIMESTAMP
                    WHERE token_hash = ? AND user_id = ? AND purpose = 'RESET_PASSWORD'
                      AND used_at IS NULL AND invalidated_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                    """, digest, id);
            if (consumed != 1) return null;
            jdbc.update("""
                    UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP, version = version + 1
                    WHERE id = ?
                    """, hash, id);
            jdbc.update("""
                    UPDATE verification_tokens SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, id);
            jdbc.update("""
                    UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND revoked_at IS NULL
                    """, id);
            jdbc.update("""
                    UPDATE guardian_pairing_codes SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE student_user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, id);
            audit.record(SecurityAudit.Event.PASSWORD_RESET, id);
            return active.getFirst();
        });
        if (email == null) return false;
        deliver(() -> mailer.sendPasswordChanged(email));
        return true;
    }

    private static boolean validPassword(String value) {
        return value != null && value.length() >= 15 && value.length() <= 128 && !value.isBlank();
    }

    private void throttle(String scope, String source, int limit) {
        if (!limiter.allow(scope, source, limit, 600)) throw new RegistrationThrottledException();
    }

    private void deliver(Runnable task) {
        try {
            executor.execute(() -> {
                try { task.run(); }
                catch (RuntimeException ex) { LOG.warn("Password security email delivery failed"); }
            });
        } catch (RuntimeException ex) {
            LOG.warn("Password security email queue unavailable");
        }
    }
}
