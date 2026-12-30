package com.senfonline.identity.internal.registration;

import com.senfonline.identity.AccountPolicy;
import com.senfonline.identity.Role;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name = "senfonline.registration.enabled", havingValue = "true")
class RegistrationService {
    private static final Logger LOG = LoggerFactory.getLogger(RegistrationService.class);
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;
    private final RegistrationMailer mailer;
    private final RegistrationRateLimiter limiter;
    private final TaskExecutor emailExecutor;
    private final Argon2PasswordEncoder encoder = new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);

    RegistrationService(JdbcTemplate jdbc, TransactionTemplate transactions,
                        RegistrationMailer mailer, RegistrationRateLimiter limiter,
                        @Qualifier("registrationEmailExecutor") TaskExecutor emailExecutor) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.mailer = mailer;
        this.limiter = limiter;
        this.emailExecutor = emailExecutor;
    }

    void register(RegistrationInput input, String source) {
        checkSource("register-source", source, 20);
        String email = input.canonicalEmail();
        String locale = input.checkedLocale();
        String zone = input.checkedTimeZone();
        // Transport validation is repeated for non-HTTP callers.
        if (input.password() == null || input.password().length() < 15 || input.password().length() > 128
                || input.displayName() == null || input.displayName().isBlank()
                || input.displayName().length() > 120) throw new IllegalArgumentException("Invalid registration");
        if (!limiter.allow("verification-email", email, 3, 3600)) return;
        // Hash even on duplicate address; avoid a fast duplicate-account oracle.
        String hash = encoder.encode(input.password());
        MailDelivery delivery = transactions.execute(status -> {
            UUID userId = UUID.randomUUID();
            List<UUID> inserted = jdbc.query("""
                    INSERT INTO users (id, email_normalized, password_hash, display_name, locale, time_zone)
                    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (email_normalized) DO NOTHING RETURNING id
                    """, (rs, row) -> rs.getObject(1, UUID.class), userId, email, hash,
                    input.displayName().strip(), locale, zone);
            if (inserted.isEmpty()) return null;
            for (Role role : AccountPolicy.registrationRoles()) {
                jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, ?)", userId, role.name());
            }
            return issueToken(userId, email);
        });
        deliver(delivery);
    }

    void resend(String rawEmail, String source) {
        checkSource("resend-source", source, 20);
        String email = RegistrationInput.canonicalize(rawEmail);
        if (!limiter.allow("verification-email", email, 3, 3600)) return;
        MailDelivery delivery = transactions.execute(status -> {
            List<UUID> users = jdbc.query("""
                    SELECT id FROM users WHERE email_normalized = ? AND status = 'PENDING_VERIFICATION'
                    AND email_verified_at IS NULL FOR UPDATE
                    """, (rs, row) -> rs.getObject(1, UUID.class), email);
            if (users.isEmpty()) return null;
            UUID userId = users.getFirst();
            jdbc.update("""
                    UPDATE verification_tokens SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND purpose = 'VERIFY_EMAIL'
                    AND used_at IS NULL AND invalidated_at IS NULL
                    """, userId);
            return issueToken(userId, email);
        });
        deliver(delivery);
    }

    boolean verify(String token, String source) {
        checkSource("verify-source", source, 30);
        if (!VerificationTokens.validFormat(token)) return false;
        String hash = VerificationTokens.digest(token);
        return Boolean.TRUE.equals(transactions.execute(status -> {
            List<UUID> ids = jdbc.query("""
                    SELECT user_id FROM verification_tokens
                    WHERE token_hash = ? AND purpose = 'VERIFY_EMAIL'
                    """, (rs, row) -> rs.getObject(1, UUID.class), hash);
            if (ids.isEmpty()) return false;
            UUID userId = ids.getFirst();
            // Always lock account first, then token, matching the resend order.
            List<UUID> pending = jdbc.query("""
                    SELECT id FROM users WHERE id = ? AND status = 'PENDING_VERIFICATION'
                    AND email_verified_at IS NULL FOR UPDATE
                    """, (rs, row) -> rs.getObject(1, UUID.class), userId);
            if (pending.isEmpty()) return false;
            int consumed = jdbc.update("""
                    UPDATE verification_tokens SET used_at = CURRENT_TIMESTAMP
                    WHERE token_hash = ? AND user_id = ? AND purpose = 'VERIFY_EMAIL'
                    AND used_at IS NULL AND invalidated_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                    """, hash, userId);
            if (consumed != 1) return false;
            int activated = jdbc.update("""
                    UPDATE users SET status = 'ACTIVE', email_verified_at = CURRENT_TIMESTAMP,
                        updated_at = CURRENT_TIMESTAMP, version = version + 1 WHERE id = ?
                    """, userId);
            if (activated != 1) throw new IllegalStateException("Verification activation failed");
            return true;
        }));
    }

    private MailDelivery issueToken(UUID userId, String email) {
        String token = VerificationTokens.generate();
        jdbc.update("""
                INSERT INTO verification_tokens (id, user_id, purpose, token_hash, expires_at)
                VALUES (?, ?, 'VERIFY_EMAIL', ?, CURRENT_TIMESTAMP + INTERVAL '30 minutes')
                """, UUID.randomUUID(), userId, VerificationTokens.digest(token));
        return new MailDelivery(email, token);
    }

    private void deliver(MailDelivery delivery) {
        if (delivery == null) return;
        try {
            // Commit precedes asynchronous delivery. Tokens are held only in a bounded memory queue.
            // Explicit resend recovers provider failure or a restart; no plaintext token at rest.
            emailExecutor.execute(() -> {
                try {
                    mailer.sendVerification(delivery.email(), delivery.token());
                } catch (RuntimeException ex) {
                    // Provider errors can contain addresses/credentials; do not log the exception.
                    LOG.warn("Verification email delivery failed; resend is available");
                }
            });
        } catch (RuntimeException ex) {
            LOG.warn("Verification email queue unavailable; resend is available");
        }
    }

    private void checkSource(String scope, String source, int limit) {
        if (!limiter.allow(scope, source, limit, 600)) throw new RegistrationThrottledException();
    }

    private record MailDelivery(String email, String token) {
        @Override public String toString() { return "MailDelivery[redacted]"; }
    }
}
