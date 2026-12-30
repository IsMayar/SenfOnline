package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.registration.RegistrationInput;
import com.senfonline.identity.internal.audit.SecurityAudit;
import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import com.senfonline.identity.internal.registration.VerificationTokens;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class SessionService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final RegistrationRateLimiter limiter;
    private final SessionTokenIssuer issuer;
    private final StaffMfa staffMfa;
    private final SecurityAudit audit;
    private final Argon2PasswordEncoder encoder = new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);
    private final String dummyHash = encoder.encode(VerificationTokens.generate());

    SessionService(JdbcTemplate jdbc, TransactionTemplate tx, RegistrationRateLimiter limiter,
                   SessionTokenIssuer issuer, StaffMfa staffMfa, SecurityAudit audit) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.limiter = limiter;
        this.issuer = issuer;
        this.staffMfa = staffMfa;
        this.audit = audit;
    }

    Optional<SessionTokens> login(String rawEmail, String password, String mfaCode, String source) {
        throttle("login-source", source, 30);
        String email;
        try { email = RegistrationInput.canonicalize(rawEmail); }
        catch (IllegalArgumentException invalid) { return Optional.empty(); }
        if (!limiter.allow("login-address", email, 8, 600)) return Optional.empty();
        if (password == null || password.length() > 128) return Optional.empty();
        List<Account> found = jdbc.query("""
                SELECT id, password_hash, status, email_verified_at FROM users WHERE email_normalized = ?
                """, (rs, row) -> new Account(rs.getObject(1, UUID.class), rs.getString(2),
                        "ACTIVE".equals(rs.getString(3)) && rs.getObject(4) != null), email);
        Account account = found.isEmpty() ? null : found.getFirst();
        boolean matched = encoder.matches(password, account == null ? dummyHash : account.hash());
        if (account == null || !matched || !account.active()) return Optional.empty();
        return Optional.ofNullable(tx.execute(status -> {
            // Lock user, re-check active status and unchanged credential before issuing.
            List<Account> locked = jdbc.query("""
                    SELECT id, password_hash, status, email_verified_at FROM users WHERE id = ? FOR UPDATE
                    """, (rs, row) -> new Account(rs.getObject(1, UUID.class), rs.getString(2),
                            "ACTIVE".equals(rs.getString(3)) && rs.getObject(4) != null), account.id());
            if (locked.isEmpty() || !locked.getFirst().active()
                    || !locked.getFirst().hash().equals(account.hash())) return null;
            UUID factor = null;
            boolean staff = staffMfa.required(account.id());
            if (staff) {
                factor = staffMfa.consume(account.id(), mfaCode);
                if (factor == null) {
                    audit.record(SecurityAudit.Event.STAFF_LOGIN_DENIED, account.id());
                    return null;
                }
                audit.record(SecurityAudit.Event.STAFF_LOGIN_SUCCEEDED, account.id());
            }
            // Staff families require fresh MFA at least every eight hours.
            return issue(account.id(), UUID.randomUUID(), Instant.now().plusSeconds(staff ? 8L * 3600 : 30L * 86400), factor);
        }));
    }

    Optional<SessionTokens> refresh(String token, String source) {
        throttle("refresh-source", source, 120);
        if (!VerificationTokens.validFormat(token)) return Optional.empty();
        String hash = VerificationTokens.digest(token);
        // Returning null from the transaction commits family revocation on reuse.
        return Optional.ofNullable(tx.execute(status -> {
            Session current = lockSession(hash);
            if (current == null) return null;
            if (current.revoked()) {
                if (current.replaced()) revokeFamily(current.userId(), current.familyId());
                return null;
            }
            if (!current.active() || !current.expiresAt().isAfter(Instant.now())
                    || !staffMfa.permitsSession(current.userId(), current.mfaFactorId())) {
                revokeFamily(current.userId(), current.familyId());
                return null;
            }
            SessionTokens replacement = issue(current.userId(), current.familyId(), current.expiresAt(), current.mfaFactorId());
            int changed = jdbc.update("""
                    UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP, replaced_by = ?
                    WHERE id = ? AND revoked_at IS NULL
                    """, replacement.sessionId(), current.id());
            if (changed != 1) throw new IllegalStateException("Session rotation failed");
            return replacement;
        }));
    }

    void logout(String token, String source) {
        throttle("logout-source", source, 120);
        if (!VerificationTokens.validFormat(token)) return;
        tx.executeWithoutResult(status -> {
            Session current = lockSession(VerificationTokens.digest(token));
            if (current != null) revokeFamily(current.userId(), current.familyId());
        });
    }

    private Session lockSession(String tokenHash) {
        List<UUID> users = jdbc.query("SELECT user_id FROM auth_sessions WHERE refresh_token_hash = ?",
                (rs, row) -> rs.getObject(1, UUID.class), tokenHash);
        if (users.isEmpty()) return null;
        UUID userId = users.getFirst();
        // All issuance, rotation and revocation paths lock the user first.
        List<Boolean> active = jdbc.query("""
                SELECT status, email_verified_at FROM users WHERE id = ? FOR UPDATE
                """, (rs, row) -> "ACTIVE".equals(rs.getString(1)) && rs.getObject(2) != null, userId);
        if (active.isEmpty()) return null;
        List<Session> sessions = jdbc.query("""
                SELECT id, user_id, family_id, expires_at, revoked_at, replaced_by, mfa_factor_id FROM auth_sessions
                WHERE refresh_token_hash = ? AND user_id = ? FOR UPDATE
                """, (rs, row) -> new Session(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                rs.getObject(3, UUID.class), rs.getObject(4, OffsetDateTime.class).toInstant(),
                rs.getObject(5) != null, rs.getObject(6) != null, active.getFirst(), rs.getObject(7, UUID.class)), tokenHash, userId);
        return sessions.isEmpty() ? null : sessions.getFirst();
    }

    private SessionTokens issue(UUID userId, UUID familyId, Instant familyExpiry, UUID factor) {
        UUID sessionId = UUID.randomUUID();
        String refresh = VerificationTokens.generate();
        jdbc.update("""
                INSERT INTO auth_sessions (id, user_id, family_id, refresh_token_hash, expires_at, mfa_factor_id)
                VALUES (?, ?, ?, ?, ?, ?)
                """, sessionId, userId, familyId, VerificationTokens.digest(refresh),
                familyExpiry.atOffset(ZoneOffset.UTC), factor);
        return new SessionTokens(sessionId, issuer.accessToken(userId, sessionId, familyExpiry),
                refresh, familyExpiry);
    }

    private void revokeFamily(UUID userId, UUID familyId) {
        jdbc.update("""
                UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP
                WHERE user_id = ? AND family_id = ? AND revoked_at IS NULL
                """, userId, familyId);
    }

    private void throttle(String scope, String source, int limit) {
        if (!limiter.allow(scope, source, limit, 600)) throw new SessionThrottledException();
    }

    record SessionTokens(UUID sessionId, String accessToken, String refreshToken, Instant refreshExpiresAt) {
        @Override public String toString() { return "SessionTokens[redacted]"; }
    }

    private record Account(UUID id, String hash, boolean active) {
        @Override public String toString() { return "Account[redacted]"; }
    }

    private record Session(UUID id, UUID userId, UUID familyId, Instant expiresAt,
                           boolean revoked, boolean replaced, boolean active, UUID mfaFactorId) {}
}
