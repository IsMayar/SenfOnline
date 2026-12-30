package com.senfonline.identity.internal.guardian;

import com.senfonline.identity.internal.audit.SecurityAudit;
import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.guardian-safety.enabled:false} && ${senfonline.guardian-review.enabled:false}")
class GuardianConsentService {
    static final String POLICY = "SENF-GUARDIAN-REQUEST-STAGING-V1";
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final RegistrationRateLimiter limiter;
    private final SecurityAudit audit;

    GuardianConsentService(JdbcTemplate jdbc, TransactionTemplate tx, RegistrationRateLimiter limiter, SecurityAudit audit) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.limiter = limiter;
        this.audit = audit;
    }

    ConsentView read(UUID actor, UUID session, UUID link) {
        return tx.execute(status -> {
            parties(actor, link, session);
            return view(link);
        });
    }

    ConsentView request(UUID actor, UUID session, UUID link, String policy, boolean acknowledged, String source) {
        if (!POLICY.equals(policy) || !acknowledged) throw fail(HttpStatus.BAD_REQUEST, "INVALID_POLICY_ACKNOWLEDGMENT");
        if (!limiter.allow("guardian-review-request-source", source, 30, 600)
                || !limiter.allow("guardian-review-request-account", actor.toString(), 5, 600))
            throw fail(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
        return tx.execute(status -> {
            Parties p = parties(actor, link, session);
            if (!actor.equals(p.guardian())) throw fail(HttpStatus.FORBIDDEN, "GUARDIAN_ONLY");
            if (!"PENDING".equals(p.status())
                    || !Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM users g JOIN users s ON s.id = ?
                    WHERE g.id = ? AND g.status = 'ACTIVE' AND g.email_verified_at IS NOT NULL
                      AND g.age_band = 'AGE_18_PLUS' AND g.eligibility_state IN ('PENDING','ELIGIBLE')
                      AND s.status = 'ACTIVE' AND s.email_verified_at IS NOT NULL
                      AND s.age_band IN ('UNDER_13','AGE_13_17') AND s.eligibility_state = 'GUARDIAN_REQUIRED')
                    """, Boolean.class, p.student(), p.guardian())))
                throw fail(HttpStatus.CONFLICT, "REVIEW_NOT_AVAILABLE");
            List<UUID> inserted = jdbc.query("""
                    INSERT INTO guardian_consent_records (id,link_id,policy_version) VALUES (?,?,?)
                    ON CONFLICT (link_id,policy_version) DO NOTHING RETURNING id
                    """, (rs,row) -> rs.getObject(1, UUID.class), UUID.randomUUID(), link, POLICY);
            if (inserted.isEmpty()) throw fail(HttpStatus.CONFLICT, "REVIEW_ALREADY_REQUESTED");
            audit.record(SecurityAudit.Event.GUARDIAN_REVIEW_REQUESTED, actor);
            return view(link);
        });
    }

    private Parties parties(UUID actor, UUID link, UUID session) {
        List<Parties> rows = jdbc.query("""
                SELECT guardian_user_id,student_user_id,status FROM guardian_links
                WHERE id = ? AND (guardian_user_id = ? OR student_user_id = ?)
                """, (rs,row) -> new Parties(rs.getObject(1,UUID.class), rs.getObject(2,UUID.class), rs.getString(3)),
                link, actor, actor);
        if (rows.isEmpty()) throw fail(HttpStatus.NOT_FOUND, "LINK_NOT_FOUND");
        Parties p = rows.getFirst();
        jdbc.query("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",
                (rs,row) -> rs.getObject(1,UUID.class), p.guardian(), p.student());
        if (!Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM auth_sessions s JOIN users u ON u.id = s.user_id
                WHERE s.id = ? AND s.user_id = ? AND u.status = 'ACTIVE' AND u.email_verified_at IS NOT NULL
                    AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP)
                """, Boolean.class, session, actor))) throw fail(HttpStatus.UNAUTHORIZED, "INVALID_SESSION");
        List<Parties> locked = jdbc.query("""
                SELECT guardian_user_id,student_user_id,status FROM guardian_links
                WHERE id = ? AND (guardian_user_id = ? OR student_user_id = ?)
                """, (rs,row) -> new Parties(rs.getObject(1,UUID.class), rs.getObject(2,UUID.class), rs.getString(3)),
                link, actor, actor);
        if (locked.isEmpty()) throw fail(HttpStatus.NOT_FOUND, "LINK_NOT_FOUND");
        return locked.getFirst();
    }

    private ConsentView view(UUID link) {
        List<ConsentView> rows = jdbc.query("""
                SELECT id,link_id,policy_version,status,version,requested_at,reviewed_at,decision_code,withdrawn_at
                FROM guardian_consent_records WHERE link_id = ? AND policy_version = ?
                """, (rs,row) -> new ConsentView(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),
                rs.getString(3),rs.getString(4),rs.getLong(5),rs.getObject(6,OffsetDateTime.class),
                rs.getObject(7,OffsetDateTime.class),rs.getString(8),rs.getObject(9,OffsetDateTime.class),true), link,POLICY);
        if (rows.isEmpty()) throw fail(HttpStatus.NOT_FOUND,"REVIEW_NOT_FOUND");
        return rows.getFirst();
    }
    private static ConsentFailure fail(HttpStatus status,String code) { return new ConsentFailure(status,code); }
    private record Parties(UUID guardian,UUID student,String status) {}
    record ConsentView(UUID id,UUID linkId,String policyVersion,String status,long version,OffsetDateTime requestedAt,
                       OffsetDateTime reviewedAt,String decisionCode,OffsetDateTime withdrawnAt,boolean stagingOnly) {}
    static final class ConsentFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        ConsentFailure(HttpStatus status,String code) { this.status=status; this.code=code; }
    }
}
