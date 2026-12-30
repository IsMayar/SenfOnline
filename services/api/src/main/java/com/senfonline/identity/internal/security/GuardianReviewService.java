package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.audit.SecurityAudit;
import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false} && ${senfonline.guardian-safety.enabled:false} && ${senfonline.guardian-review.enabled:false}")
class GuardianReviewService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final StaffMfa mfa;
    private final RegistrationRateLimiter limiter;
    private final SecurityAudit audit;

    GuardianReviewService(JdbcTemplate jdbc,TransactionTemplate tx,StaffMfa mfa,
                          RegistrationRateLimiter limiter,SecurityAudit audit) {
        this.jdbc=jdbc; this.tx=tx; this.mfa=mfa; this.limiter=limiter; this.audit=audit;
    }

    ReviewView read(UUID actor,UUID sid,UUID review) {
        return tx.execute(status -> {
            Participants parties=lock(actor,review);
            authorize(actor,sid);
            checkScope(actor,parties);
            return view(review);
        });
    }

    Result decide(UUID actor,UUID sid,UUID review,long version,String mfaCode,String decision,String reason,String source) {
        if (!limiter.allow("guardian-review-admin-source",source,30,600)
                || !limiter.allow("guardian-review-admin-account",actor.toString(),12,600))
            throw new SessionThrottledException();
        return tx.execute(status -> {
            Participants parties=lock(actor,review);
            UUID factor=authorize(actor,sid);
            if (!factor.equals(mfa.consume(actor,mfaCode))) return Result.error(HttpStatus.FORBIDDEN,"MFA_REQUIRED");
            try { checkScope(actor,parties); }
            catch (ReviewFailure ex) { return Result.error(ex.status,ex.code); }
            ReviewView current=view(review);
            if (current.version()!=version) return Result.error(HttpStatus.CONFLICT,"STALE_REVIEW");
            if (!"PENDING_REVIEW".equals(current.status()) || !"PENDING".equals(current.linkStatus()))
                return Result.error(HttpStatus.CONFLICT,"REVIEW_NOT_PENDING");
            boolean staging="REVIEWED_STAGING".equals(decision) && "STAGING_REVIEW_COMPLETE".equals(reason);
            boolean rejected="REJECTED".equals(decision) && List.of("RELATIONSHIP_UNCONFIRMED","INELIGIBLE").contains(reason);
            if (!staging && !rejected) return Result.error(HttpStatus.BAD_REQUEST,"INVALID_DECISION");
            if (staging && !Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM users g JOIN users s ON s.id=?
                    WHERE g.id=? AND g.status='ACTIVE' AND g.email_verified_at IS NOT NULL
                      AND g.age_band='AGE_18_PLUS' AND g.eligibility_state IN ('PENDING','ELIGIBLE')
                      AND s.status='ACTIVE' AND s.email_verified_at IS NOT NULL
                      AND s.age_band IN ('UNDER_13','AGE_13_17') AND s.eligibility_state='GUARDIAN_REQUIRED')
                    """,Boolean.class,parties.student(),parties.guardian())))
                return Result.error(HttpStatus.CONFLICT,"REVIEW_NOT_AVAILABLE");
            jdbc.update("""
                    UPDATE guardian_consent_records SET status=?, reviewed_by=?, reviewed_at=CURRENT_TIMESTAMP,
                        decision_code=?, version=version+1 WHERE id=?
                    """,decision,actor,reason,review);
            if (rejected) {
                jdbc.update("UPDATE guardian_links SET status='REJECTED' WHERE id=?",current.linkId());
                jdbc.update("""
                        UPDATE guardian_pairing_codes SET invalidated_at=CURRENT_TIMESTAMP
                        WHERE student_user_id=? AND used_at IS NULL AND invalidated_at IS NULL
                        """,parties.student());
            }
            // Never mark the link VERIFIED, grant GUARDIAN, or establish learning eligibility.
            audit.record(staging ? SecurityAudit.Event.GUARDIAN_REVIEW_STAGED : SecurityAudit.Event.GUARDIAN_REVIEW_REJECTED,actor);
            return Result.ok(view(review));
        });
    }

    private Participants lock(UUID actor,UUID review) {
        List<Participants> found=jdbc.query("""
                SELECT l.guardian_user_id,l.student_user_id FROM guardian_consent_records c
                JOIN guardian_links l ON l.id=c.link_id WHERE c.id=?
                """,(rs,row)->new Participants(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class)),review);
        Participants p=found.isEmpty()?null:found.getFirst();
        jdbc.query("SELECT id FROM users WHERE id IN (?,?,?) ORDER BY id FOR UPDATE",
                (rs,row)->rs.getObject(1,UUID.class),actor,p==null?actor:p.guardian(),p==null?actor:p.student());
        return p;
    }
    private UUID authorize(UUID actor,UUID sid) {
        List<UUID> factors=jdbc.query("""
                SELECT s.mfa_factor_id FROM auth_sessions s JOIN users u ON u.id=s.user_id
                JOIN staff_mfa_factors f ON f.id=s.mfa_factor_id AND f.user_id=u.id
                WHERE s.id=? AND u.id=? AND u.status='ACTIVE' AND u.email_verified_at IS NOT NULL
                  AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP AND f.revoked_at IS NULL
                  AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                     WHERE ur.user_id=u.id AND ur.role='ADMIN' AND rp.permission='guardian:review')
                """,(rs,row)->rs.getObject(1,UUID.class),sid,actor);
        if (factors.size()!=1 || !mfa.permitsSession(actor,factors.getFirst()))
            throw new ReviewFailure(HttpStatus.FORBIDDEN,"FORBIDDEN");
        return factors.getFirst();
    }
    private void checkScope(UUID actor,Participants p) {
        if (p==null) throw new ReviewFailure(HttpStatus.NOT_FOUND,"REVIEW_NOT_FOUND");
        if (actor.equals(p.guardian()) || actor.equals(p.student()))
            throw new ReviewFailure(HttpStatus.FORBIDDEN,"PARTICIPANT_REVIEW_FORBIDDEN");
    }
    private ReviewView view(UUID review) {
        return jdbc.queryForObject("""
                SELECT c.id,c.link_id,c.policy_version,c.status,c.version,c.decision_code,l.status
                FROM guardian_consent_records c JOIN guardian_links l ON l.id=c.link_id WHERE c.id=?
                """,(rs,row)->new ReviewView(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),rs.getString(3),
                rs.getString(4),rs.getLong(5),rs.getString(6),rs.getString(7),true),review);
    }

    private record Participants(UUID guardian,UUID student) {}
    record ReviewView(UUID id,UUID linkId,String policyVersion,String status,long version,String decisionCode,String linkStatus,boolean stagingOnly) {}
    record Result(ReviewView view,HttpStatus status,String code) {
        static Result ok(ReviewView view) { return new Result(view,HttpStatus.OK,null); }
        static Result error(HttpStatus status,String code) { return new Result(null,status,code); }
    }
    static final class ReviewFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        ReviewFailure(HttpStatus status,String code) { this.status=status;this.code=code; }
    }
}
