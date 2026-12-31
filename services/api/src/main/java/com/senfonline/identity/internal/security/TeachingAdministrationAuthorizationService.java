package com.senfonline.identity.internal.security;

import com.senfonline.identity.TeachingAdministrationAuthorization;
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
class TeachingAdministrationAuthorizationService implements TeachingAdministrationAuthorization {
    private final JdbcTemplate jdbc;
    private final StaffMfa mfa;
    private final SecurityAudit audit;

    TeachingAdministrationAuthorizationService(JdbcTemplate jdbc, StaffMfa mfa, SecurityAudit audit) {
        this.jdbc = jdbc; this.mfa = mfa; this.audit = audit;
    }

    @Override public void lockParticipants(UUID actor, UUID applicant) {
        jdbc.query("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",
                (rs,row) -> rs.getObject(1,UUID.class), actor, applicant == null ? actor : applicant);
    }

    @Override public UUID authorizedFactor(UUID actor, UUID session) {
        return authorizedFactorFor(actor,session,"teacher:review");
    }

    @Override public UUID authorizedCourseReviewFactor(UUID actor, UUID session) {
        return authorizedFactorFor(actor,session,"course:review");
    }

    @Override public UUID authorizedActivationFactor(UUID actor, UUID session) {
        return authorizedFactorFor(actor,session,"teacher:activate");
    }

    private UUID authorizedFactorFor(UUID actor, UUID session, String permission) {
        List<UUID> factors = jdbc.query("""
                SELECT s.mfa_factor_id FROM auth_sessions s JOIN users u ON u.id=s.user_id
                JOIN staff_mfa_factors f ON f.id=s.mfa_factor_id AND f.user_id=u.id
                WHERE s.id=? AND u.id=? AND u.status='ACTIVE' AND u.email_verified_at IS NOT NULL
                AND u.email_normalized LIKE '%@example.invalid'
                AND s.revoked_at IS NULL AND s.expires_at>CURRENT_TIMESTAMP AND f.revoked_at IS NULL
                AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                    WHERE ur.user_id=u.id AND ur.role='ADMIN' AND rp.permission=?)
                """, (rs,row) -> rs.getObject(1,UUID.class),session,actor,permission);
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

    @Override public String eligibleActivationDisplayName(UUID applicant) {
        List<String> names=jdbc.queryForList("""
                SELECT display_name FROM users u WHERE u.id=? AND u.email_normalized LIKE '%@example.invalid'
                    AND u.status='ACTIVE' AND u.email_verified_at IS NOT NULL
                    AND u.age_band='AGE_18_PLUS' AND u.eligibility_state='ELIGIBLE'
                    AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role='STUDENT')
                    AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id
                        AND role IN ('TEACHER','ADMIN','TEACHER_REVIEWER','MODERATOR','SUPPORT','AUDITOR'))
                """,String.class,applicant);
        return names.isEmpty()?null:names.getFirst();
    }

    @Override public boolean grantSyntheticTeacherRole(UUID actor, UUID applicant) {
        if (actor.equals(applicant) || eligibleActivationDisplayName(applicant)==null) return false;
        int added=jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?,'TEACHER') ON CONFLICT DO NOTHING",applicant);
        if (added==1) invalidateSessions(applicant);
        return added==1;
    }

    @Override public void revokeSyntheticTeacherRole(UUID actor, UUID applicant) {
        if (actor.equals(applicant) || !Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM users WHERE id=? AND email_normalized LIKE '%@example.invalid')
                """,Boolean.class,applicant))) throw new IllegalStateException("Invalid synthetic teacher target");
        jdbc.update("DELETE FROM user_roles WHERE user_id=? AND role='TEACHER'",applicant);
        invalidateSessions(applicant);
    }

    private void invalidateSessions(UUID applicant) {
        jdbc.update("UPDATE users SET version=version+1,updated_at=CURRENT_TIMESTAMP WHERE id=?",applicant);
        jdbc.update("UPDATE auth_sessions SET revoked_at=CURRENT_TIMESTAMP WHERE user_id=? AND revoked_at IS NULL",applicant);
    }

    @Override public void recordActivation(UUID actor, boolean activated) {
        audit.record(activated ? SecurityAudit.Event.TEACHER_ACTIVATED : SecurityAudit.Event.TEACHER_ACTIVATION_REVOKED,actor);
    }

    @Override public void recordDecision(UUID actor, boolean approved) {
        audit.record(approved ? SecurityAudit.Event.TEACHER_APPLICATION_APPROVED :
                SecurityAudit.Event.TEACHER_APPLICATION_REJECTED,actor);
    }
}
