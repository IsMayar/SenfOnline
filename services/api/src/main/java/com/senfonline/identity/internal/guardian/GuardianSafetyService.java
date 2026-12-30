package com.senfonline.identity.internal.guardian;

import com.senfonline.identity.AgeBand;
import com.senfonline.identity.internal.audit.SecurityAudit;
import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import com.senfonline.identity.internal.registration.VerificationTokens;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.guardian-safety.enabled:false}")
class GuardianSafetyService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final RegistrationRateLimiter limiter;
    private final SecurityAudit audit;

    GuardianSafetyService(JdbcTemplate jdbc, TransactionTemplate tx, RegistrationRateLimiter limiter, SecurityAudit audit) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.limiter = limiter;
        this.audit = audit;
    }

    SafetyView read(UUID user, UUID session) {
        return tx.execute(status -> {
            lock(user, user);
            return requireSession(user, session);
        });
    }

    SafetyView declare(UUID user, UUID session, AgeBand band) {
        if (band == null || band == AgeBand.UNKNOWN) throw failure(HttpStatus.BAD_REQUEST, "INVALID_AGE_BAND");
        return tx.execute(status -> {
            lock(user, user);
            SafetyView prior = requireSession(user, session);
            if (prior.ageBand() == band) return prior;
            if (prior.ageBand() != AgeBand.UNKNOWN || !"PENDING".equals(prior.eligibilityState()))
                throw failure(HttpStatus.CONFLICT, "AGE_REVIEW_REQUIRED");
            // A self-declared adult stays pending; minors can never unlock eligibility here.
            jdbc.update("""
                    UPDATE users SET age_band = ?, age_declared_at = CURRENT_TIMESTAMP,
                        eligibility_state = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                    """, band.name(), band.minor() ? "GUARDIAN_REQUIRED" : "PENDING", user);
            audit.record(SecurityAudit.Event.AGE_BAND_DECLARED, user);
            return account(user);
        });
    }

    PairingCode create(UUID student, UUID session, String source) {
        throttle("guardian-create", student, source, 3);
        return tx.execute(status -> {
            lock(student, student);
            SafetyView view = requireSession(student, session);
            if (!view.ageBand().minor() || !"GUARDIAN_REQUIRED".equals(view.eligibilityState()) || !isStudent(student))
                throw failure(HttpStatus.FORBIDDEN, "PAIRING_NOT_AVAILABLE");
            invalidateCodes(student);
            String token = VerificationTokens.generate();
            OffsetDateTime expires = jdbc.queryForObject("""
                    INSERT INTO guardian_pairing_codes (id,student_user_id,token_hash,expires_at)
                    VALUES (?,?,?,CURRENT_TIMESTAMP + INTERVAL '15 minutes') RETURNING expires_at
                    """, OffsetDateTime.class, UUID.randomUUID(), student, VerificationTokens.digest(token));
            return new PairingCode(token, expires);
        });
    }

    void cancel(UUID student, UUID session) {
        tx.executeWithoutResult(status -> {
            lock(student, student);
            requireSession(student, session);
            invalidateCodes(student);
        });
    }

    LinkView claim(UUID guardian, UUID session, String rawToken, String source) {
        throttle("guardian-claim", guardian, source, 8);
        if (!VerificationTokens.validFormat(rawToken)) throw invalidPairing();
        String digest = VerificationTokens.digest(rawToken);
        List<UUID> candidates = jdbc.query("""
                SELECT student_user_id FROM guardian_pairing_codes WHERE token_hash = ?
                    AND used_at IS NULL AND invalidated_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                """, (rs,row) -> rs.getObject(1, UUID.class), digest);
        if (candidates.isEmpty() || guardian.equals(candidates.getFirst())) throw invalidPairing();
        UUID student = candidates.getFirst();
        return tx.execute(status -> {
            lock(guardian, student);
            SafetyView adult = requireSession(guardian, session);
            SafetyView child = account(student);
            if (adult.ageBand() != AgeBand.AGE_18_PLUS
                    || !List.of("PENDING", "ELIGIBLE").contains(adult.eligibilityState())
                    || child == null || !child.ageBand().minor()
                    || !"GUARDIAN_REQUIRED".equals(child.eligibilityState()) || !isStudent(student))
                throw invalidPairing();
            // A pre-existing link is never reopened through a pairing claim.
            if (Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM guardian_links WHERE guardian_user_id = ? AND student_user_id = ?)
                    """, Boolean.class, guardian, student))) throw invalidPairing();
            int changed = jdbc.update("""
                    UPDATE guardian_pairing_codes SET used_at = CURRENT_TIMESTAMP, claimed_by = ?
                    WHERE token_hash = ? AND student_user_id = ? AND used_at IS NULL
                        AND invalidated_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                    """, guardian, digest, student);
            if (changed != 1) throw invalidPairing();
            UUID id = UUID.randomUUID();
            jdbc.update("INSERT INTO guardian_links (id,guardian_user_id,student_user_id) VALUES (?,?,?)",
                    id, guardian, student);
            audit.record(SecurityAudit.Event.GUARDIAN_LINK_REQUESTED, guardian);
            return link(guardian, id);
        });
    }

    List<LinkView> links(UUID actor, UUID session) {
        return tx.execute(status -> {
            lock(actor, actor);
            requireSession(actor, session);
            return jdbc.query("""
                    SELECT id, CASE WHEN guardian_user_id = ? THEN 'AS_GUARDIAN' ELSE 'AS_STUDENT' END,
                        status, created_at, revoked_at FROM guardian_links
                    WHERE guardian_user_id = ? OR student_user_id = ?
                    ORDER BY created_at DESC, id DESC LIMIT 100
                    """, (rs,row) -> new LinkView(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
                            rs.getObject(4, OffsetDateTime.class), rs.getObject(5, OffsetDateTime.class)), actor, actor, actor);
        });
    }

    void revoke(UUID actor, UUID session, UUID linkId) {
        tx.executeWithoutResult(status -> {
            List<Participants> rows = jdbc.query("""
                    SELECT guardian_user_id,student_user_id FROM guardian_links
                    WHERE id = ? AND (guardian_user_id = ? OR student_user_id = ?)
                    """, (rs,row) -> new Participants(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class)),
                    linkId, actor, actor);
            if (rows.isEmpty()) throw failure(HttpStatus.NOT_FOUND, "LINK_NOT_FOUND");
            Participants parties = rows.getFirst();
            lock(parties.guardian(), parties.student());
            requireSession(actor, session);
            LinkView current = link(actor, linkId);
            if (current == null) throw failure(HttpStatus.NOT_FOUND, "LINK_NOT_FOUND");
            if ("REVOKED".equals(current.status())) return;
            if (!List.of("PENDING", "VERIFIED").contains(current.status()))
                throw failure(HttpStatus.CONFLICT, "LINK_NOT_REVOCABLE");
            jdbc.update("""
                    UPDATE guardian_links SET status = 'REVOKED', revoked_at = CURRENT_TIMESTAMP, revoked_by = ?
                    WHERE id = ?
                    """, actor, linkId);
            int withdrawn = jdbc.update("""
                    UPDATE guardian_consent_records SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP,
                        withdrawn_by = ?, version = version + 1
                    WHERE link_id = ? AND status IN ('PENDING_REVIEW','REVIEWED_STAGING')
                    """, actor, linkId);
            if (withdrawn > 0) audit.record(SecurityAudit.Event.GUARDIAN_REVIEW_WITHDRAWN, actor);
            invalidateCodes(parties.student());
            if ("VERIFIED".equals(current.status())) {
                // Conservative on any previously approved link withdrawal; preserve stronger restrictions.
                jdbc.update("""
                        UPDATE users SET eligibility_state = 'GUARDIAN_REQUIRED', version = version + 1,
                            updated_at = CURRENT_TIMESTAMP WHERE id = ? AND eligibility_state IN ('ELIGIBLE','PENDING')
                        """, parties.student());
                jdbc.update("""
                        UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP
                        WHERE user_id = ? AND revoked_at IS NULL
                        """, parties.student());
            }
            audit.record(SecurityAudit.Event.GUARDIAN_LINK_REVOKED, actor);
        });
    }

    private void lock(UUID first, UUID second) {
        jdbc.query("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",
                (rs,row) -> rs.getObject(1, UUID.class), first, second);
    }
    private SafetyView requireSession(UUID user, UUID session) {
        SafetyView account = account(user);
        if (account == null || !Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE id = ? AND user_id = ?
                    AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP)
                """, Boolean.class, session, user))) throw failure(HttpStatus.UNAUTHORIZED, "INVALID_SESSION");
        return account;
    }
    private SafetyView account(UUID user) {
        List<SafetyView> accounts = jdbc.query("""
                SELECT age_band,eligibility_state,version FROM users
                WHERE id = ? AND status = 'ACTIVE' AND email_verified_at IS NOT NULL
                """, (rs,row) -> new SafetyView(AgeBand.valueOf(rs.getString(1)), rs.getString(2), rs.getLong(3)), user);
        return accounts.isEmpty() ? null : accounts.getFirst();
    }
    private boolean isStudent(UUID user) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id = ? AND role = 'STUDENT')
                """, Boolean.class, user));
    }
    private LinkView link(UUID actor, UUID id) {
        List<LinkView> rows = jdbc.query("""
                SELECT id, CASE WHEN guardian_user_id = ? THEN 'AS_GUARDIAN' ELSE 'AS_STUDENT' END,
                    status,created_at,revoked_at FROM guardian_links
                WHERE id = ? AND (guardian_user_id = ? OR student_user_id = ?)
                """, (rs,row) -> new LinkView(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
                        rs.getObject(4, OffsetDateTime.class), rs.getObject(5, OffsetDateTime.class)), actor, id, actor, actor);
        return rows.isEmpty() ? null : rows.getFirst();
    }
    private void invalidateCodes(UUID student) {
        jdbc.update("""
                UPDATE guardian_pairing_codes SET invalidated_at = CURRENT_TIMESTAMP
                WHERE student_user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                """, student);
    }
    private void throttle(String scope, UUID actor, String source, int count) {
        if (!limiter.allow(scope + "-source", source, 30, 600) || !limiter.allow(scope + "-account", actor.toString(), count, 600))
            throw failure(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
    }
    private static SafetyFailure invalidPairing() { return failure(HttpStatus.BAD_REQUEST, "INVALID_PAIRING"); }
    private static SafetyFailure failure(HttpStatus status, String code) { return new SafetyFailure(status, code); }

    record SafetyView(AgeBand ageBand, String eligibilityState, long version) {}
    record PairingCode(String token, OffsetDateTime expiresAt) {
        @Override public String toString() { return "PairingCode[redacted]"; }
    }
    record LinkView(UUID id, String direction, String status, OffsetDateTime createdAt, OffsetDateTime revokedAt) {}
    private record Participants(UUID guardian, UUID student) {}
    static final class SafetyFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        SafetyFailure(HttpStatus status, String code) { this.status = status; this.code = code; }
    }
}
