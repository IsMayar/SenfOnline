package com.senfonline.identity.internal.security;

import com.senfonline.identity.TeacherReviewAuthorization;
import com.senfonline.identity.internal.audit.SecurityAudit;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(propagation = Propagation.MANDATORY)
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false} && ${senfonline.teacher-review.enabled:false}")
class TeacherReviewAuthorizationService implements TeacherReviewAuthorization {
    private final JdbcTemplate jdbc;
    private final StaffMfa mfa;
    private final SecurityAudit audit;

    TeacherReviewAuthorizationService(JdbcTemplate jdbc, StaffMfa mfa, SecurityAudit audit) {
        this.jdbc = jdbc; this.mfa = mfa; this.audit = audit;
    }

    @Override public void lockParticipants(UUID actor, UUID applicant) {
        jdbc.query("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",
                (rs,row) -> rs.getObject(1,UUID.class), actor, applicant == null ? actor : applicant);
    }

    @Override public UUID authorizedFactor(UUID actor, UUID session) {
        List<UUID> factors = jdbc.query("""
                SELECT s.mfa_factor_id FROM auth_sessions s JOIN users u ON u.id=s.user_id
                JOIN staff_mfa_factors f ON f.id=s.mfa_factor_id AND f.user_id=u.id
                WHERE s.id=? AND u.id=? AND u.status='ACTIVE' AND u.email_verified_at IS NOT NULL
                AND u.email_normalized LIKE '%@example.invalid'
                AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP AND f.revoked_at IS NULL
                AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                    WHERE ur.user_id=u.id AND ur.role='ADMIN' AND rp.permission='teacher:review')
                """, (rs,row) -> rs.getObject(1,UUID.class),session,actor);
        return factors.size()==1 && mfa.permitsSession(actor,factors.getFirst()) ? factors.getFirst() : null;
    }

    @Override public boolean consumeFreshCode(UUID actor, UUID sessionFactor, String code) {
        return sessionFactor != null && sessionFactor.equals(mfa.consume(actor, code));
    }

    @Override public boolean eligibleSyntheticApplicant(UUID applicant) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM users WHERE id=? AND email_normalized LIKE '%@example.invalid'
                    AND status='ACTIVE' AND email_verified_at IS NOT NULL AND age_band='AGE_18_PLUS'
                    AND eligibility_state='ELIGIBLE')
                """,Boolean.class,applicant));
    }

    @Override public void recordDecision(UUID actor, boolean approved) {
        audit.record(approved ? SecurityAudit.Event.TEACHER_APPLICATION_APPROVED :
                SecurityAudit.Event.TEACHER_APPLICATION_REJECTED,actor);
    }
}
