package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import com.senfonline.identity.internal.audit.SecurityAudit;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class AccountSecurityService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final RegistrationRateLimiter limiter;
    private final SecurityAudit audit;
    private final Argon2PasswordEncoder encoder = new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);

    AccountSecurityService(JdbcTemplate jdbc, TransactionTemplate tx, RegistrationRateLimiter limiter, SecurityAudit audit) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.limiter = limiter;
        this.audit = audit;
    }

    List<SessionView> list(UUID userId, UUID sessionId) {
        return jdbc.query("""
                SELECT id, created_at, expires_at, device_label FROM auth_sessions
                WHERE user_id = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                ORDER BY created_at DESC, id DESC LIMIT 100
                """, (rs, row) -> new SessionView(rs.getObject(1, UUID.class),
                        rs.getObject(2, OffsetDateTime.class), rs.getObject(3, OffsetDateTime.class),
                        rs.getString(4), sessionId.equals(rs.getObject(1, UUID.class))), userId);
    }

    boolean revoke(UUID userId, UUID currentSessionId, UUID targetSessionId) {
        return Boolean.TRUE.equals(tx.execute(status -> {
            if (lockActiveAccount(userId).isEmpty() || !currentSessionActive(userId, currentSessionId)) return false;
            List<UUID> families = jdbc.query("""
                    SELECT family_id FROM auth_sessions WHERE id = ? AND user_id = ?
                      AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                    """, (rs, row) -> rs.getObject(1, UUID.class), targetSessionId, userId);
            if (families.isEmpty()) return false;
            jdbc.update("""
                    UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ?
                      AND family_id = ? AND revoked_at IS NULL
                    """, userId, families.getFirst());
            audit.record(SecurityAudit.Event.SESSION_REVOKED, userId);
            return true;
        }));
    }

    boolean changePassword(UUID userId, UUID sessionId, String currentPassword, String newPassword, String source) {
        if (!limiter.allow("password-change-source", source, 30, 600)
                || !limiter.allow("password-change-account", userId.toString(), 5, 600)) {
            throw new SessionThrottledException();
        }
        if (currentPassword == null || currentPassword.length() > 128 || newPassword == null
                || newPassword.length() < 15 || newPassword.length() > 128
                || newPassword.isBlank() || newPassword.equals(currentPassword)) return false;
        List<String> hashes = jdbc.query("""
                SELECT password_hash FROM users WHERE id = ? AND status = 'ACTIVE'
                   AND email_verified_at IS NOT NULL
                """, (rs, row) -> rs.getString(1), userId);
        if (hashes.isEmpty() || !encoder.matches(currentPassword, hashes.getFirst())) return false;
        String previous = hashes.getFirst();
        String replacement = encoder.encode(newPassword);
        return Boolean.TRUE.equals(tx.execute(status -> {
            List<String> locked = lockActiveAccount(userId);
            if (locked.isEmpty() || !previous.equals(locked.getFirst()) || !currentSessionActive(userId, sessionId)) {
                return false;
            }
            jdbc.update("""
                    UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP, version = version + 1 WHERE id = ?
                    """, replacement, userId);
            jdbc.update("""
                    UPDATE verification_tokens SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, userId);
            jdbc.update("""
                    UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL
                    """, userId);
            jdbc.update("""
                    UPDATE guardian_pairing_codes SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE student_user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, userId);
            audit.record(SecurityAudit.Event.PASSWORD_CHANGED, userId);
            return true;
        }));
    }

    private List<String> lockActiveAccount(UUID id) {
        return jdbc.query("""
                SELECT password_hash FROM users WHERE id = ? AND status = 'ACTIVE'
                  AND email_verified_at IS NOT NULL FOR UPDATE
                """, (rs, row) -> rs.getString(1), id);
    }

    private boolean currentSessionActive(UUID userId, UUID sessionId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE id = ? AND user_id = ?
                  AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP)
                """, Boolean.class, sessionId, userId));
    }

    record SessionView(UUID id, OffsetDateTime createdAt, OffsetDateTime expiresAt, String deviceLabel,
                       boolean currentSession) {}
}
