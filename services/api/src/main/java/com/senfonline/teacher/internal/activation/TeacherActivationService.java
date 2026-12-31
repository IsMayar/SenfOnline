package com.senfonline.teacher.internal.activation;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.AccountStatus;
import com.senfonline.identity.TeachingAdministrationAuthorization;
import com.senfonline.teacher.TeacherApplicationPolicy;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false} && ${senfonline.teacher-applications.enabled:false} && ${senfonline.teacher-review.enabled:false} && ${senfonline.teacher-activation.enabled:false}")
class TeacherActivationService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final TeachingAdministrationAuthorization staff;
    private final AccountSessionAccess identity;

    TeacherActivationService(JdbcTemplate jdbc,TransactionTemplate tx,TeachingAdministrationAuthorization staff,AccountSessionAccess identity) {
        this.jdbc=jdbc; this.tx=tx; this.staff=staff; this.identity=identity;
    }

    ActivationView read(UUID actor,UUID session,UUID application) {
        return tx.execute(status -> {
            Target target=authorize(actor,session,application);
            return new ActivationView(application,target.version(),findProfile(application));
        });
    }

    ActivationView activate(UUID actor,UUID session,UUID application,long version,String mfa,String source) {
        throttle(actor,source);
        return tx.execute(status -> {
            Target target=authorize(actor,session,application);
            if (target.version()!=version) throw failure(HttpStatus.CONFLICT,"STALE_APPLICATION");
            if (!"APPROVED".equals(target.status()) || target.review()==null)
                throw failure(HttpStatus.CONFLICT,"APPROVED_REVIEW_REQUIRED");
            if (findProfile(application)!=null) throw failure(HttpStatus.CONFLICT,"ACTIVATION_ALREADY_EXISTS");
            String display=staff.eligibleActivationDisplayName(target.applicant());
            if (display==null || !hasLabels(application)) throw failure(HttpStatus.CONFLICT,"ACTIVATION_NOT_ELIGIBLE");
            requireFresh(actor,session,mfa);
            jdbc.update("""
                    INSERT INTO teacher_profiles (id,application_id,teacher_user_id,review_id,display_name,activated_by)
                    VALUES (?,?,?,?,?,?)
                    """,UUID.randomUUID(),application,target.applicant(),target.review(),display,actor);
            if (!staff.grantSyntheticTeacherRole(actor,target.applicant()))
                throw failure(HttpStatus.CONFLICT,"ACTIVATION_NOT_ELIGIBLE");
            staff.recordActivation(actor,true);
            return new ActivationView(application,target.version(),findProfile(application));
        });
    }

    ActivationView revoke(UUID actor,UUID session,UUID application,long version,String mfa,String reason,String source) {
        throttle(actor,source);
        if (!Set.of("ELIGIBILITY_LOST","POLICY_VIOLATION","USER_REQUEST","REVIEW_REQUIRED").contains(reason))
            throw failure(HttpStatus.BAD_REQUEST,"INVALID_REVOCATION_REASON");
        return tx.execute(status -> {
            Target target=authorize(actor,session,application);
            ProfileView profile=findProfile(application);
            if (profile==null) throw failure(HttpStatus.NOT_FOUND,"ACTIVATION_NOT_FOUND");
            if (profile.version()!=version) throw failure(HttpStatus.CONFLICT,"STALE_ACTIVATION");
            if (!"ACTIVE".equals(profile.status())) throw failure(HttpStatus.CONFLICT,"ACTIVATION_NOT_ACTIVE");
            requireFresh(actor,session,mfa);
            int changed=jdbc.update("""
                    UPDATE teacher_profiles SET status='REVOKED',version=version+1,revoked_by=?,
                        revoked_at=CURRENT_TIMESTAMP,revocation_reason=? WHERE application_id=? AND status='ACTIVE' AND version=?
                    """,actor,reason,application,version);
            if (changed!=1) throw failure(HttpStatus.CONFLICT,"STALE_ACTIVATION");
            staff.revokeSyntheticTeacherRole(actor,target.applicant());
            staff.recordActivation(actor,false);
            return new ActivationView(application,target.version(),findProfile(application));
        });
    }

    ProfileView ownProfile(UUID user,UUID session) {
        return tx.execute(status -> {
            var account=identity.lockActiveAccount(user,session);
            if (account==null) throw failure(HttpStatus.UNAUTHORIZED,"INVALID_SESSION");
            if (!account.syntheticAccount() || !TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE,true,
                    account.ageBand(),account.eligibility()) || !identity.hasTeacherProfilePermission(user))
                throw failure(HttpStatus.FORBIDDEN,"TEACHER_PROFILE_NOT_AVAILABLE");
            List<UUID> ids=jdbc.query("""
                    SELECT p.application_id FROM teacher_profiles p JOIN teacher_applications a ON a.id=p.application_id
                    JOIN teacher_application_reviews r ON r.id=p.review_id AND r.application_id=a.id
                    WHERE p.teacher_user_id=? AND p.status='ACTIVE' AND p.synthetic_only
                        AND a.status='APPROVED' AND r.decision='APPROVED' AND r.submitted_version=a.version-1
                    """,(rs,row)->rs.getObject(1,UUID.class),user);
            if (ids.isEmpty()) throw failure(HttpStatus.FORBIDDEN,"TEACHER_PROFILE_NOT_AVAILABLE");
            return findProfile(ids.getFirst());
        });
    }

    private Target authorize(UUID actor,UUID session,UUID application) {
        // Look up identity only to acquire both account locks in deterministic order.
        List<UUID> owners=jdbc.query("""
                SELECT a.applicant_user_id FROM teacher_applications a JOIN users u ON u.id=a.applicant_user_id
                WHERE a.id=? AND u.email_normalized LIKE '%@example.invalid'
                """,(rs,row)->rs.getObject(1,UUID.class),application);
        UUID owner=owners.isEmpty()?null:owners.getFirst();
        staff.lockParticipants(actor,owner);
        if (staff.authorizedActivationFactor(actor,session)==null) throw failure(HttpStatus.FORBIDDEN,"FORBIDDEN");
        if (owner==null) throw failure(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND");
        if (owner.equals(actor)) throw failure(HttpStatus.FORBIDDEN,"SELF_ACTIVATION_FORBIDDEN");
        List<Target> targets=jdbc.query("""
                SELECT a.applicant_user_id,a.status,a.version,r.id FROM teacher_applications a
                JOIN users u ON u.id=a.applicant_user_id
                LEFT JOIN teacher_application_reviews r ON r.application_id=a.id AND r.applicant_user_id=a.applicant_user_id
                    AND r.submitted_version=a.version-1 AND r.decision='APPROVED'
                    WHERE a.id=? AND a.applicant_user_id=? AND u.email_normalized LIKE '%@example.invalid'
                    AND a.status='APPROVED' FOR UPDATE OF a
                """,(rs,row)->new Target(rs.getObject(1,UUID.class),rs.getString(2),rs.getLong(3),rs.getObject(4,UUID.class)),application,owner);
        // Do not disclose private drafts. Revocation remains possible for ineligible/suspended synthetic accounts.
        if (targets.isEmpty()) throw failure(HttpStatus.CONFLICT,"APPROVED_REVIEW_REQUIRED");
        return targets.getFirst();
    }

    private boolean hasLabels(UUID application) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM teacher_application_subjects WHERE application_id=?)
                    AND EXISTS(SELECT 1 FROM teacher_application_languages WHERE application_id=?)
                """,Boolean.class,application,application));
    }

    private ProfileView findProfile(UUID application) {
        List<ProfileView> rows=jdbc.query("""
                SELECT p.id,p.status,p.version,p.display_name,a.headline,a.biography,a.qualifications_summary,
                    a.years_experience,p.activated_at,p.revoked_at,p.revocation_reason
                FROM teacher_profiles p JOIN teacher_applications a ON a.id=p.application_id
                WHERE p.application_id=? AND p.synthetic_only FOR UPDATE OF p
                """,(rs,row)->new ProfileView(rs.getObject(1,UUID.class),rs.getString(2),rs.getLong(3),rs.getString(4),
                rs.getString(5),rs.getString(6),rs.getString(7),rs.getObject(8,Integer.class),List.of(),List.of(),
                rs.getObject(9,OffsetDateTime.class),rs.getObject(10,OffsetDateTime.class),rs.getString(11),true,false),application);
        if (rows.isEmpty()) return null;
        var r=rows.getFirst();
        return new ProfileView(r.id(),r.status(),r.version(),r.displayName(),r.headline(),r.biography(),r.qualificationsSummary(),
                r.yearsExperience(),jdbc.queryForList("SELECT subject FROM teacher_application_subjects WHERE application_id=? ORDER BY subject",String.class,application),
                jdbc.queryForList("SELECT language FROM teacher_application_languages WHERE application_id=? ORDER BY language",String.class,application),
                r.activatedAt(),r.revokedAt(),r.revocationReason(),true,false);
    }

    private void requireFresh(UUID actor,UUID session,String code) {
        if (!staff.consumeFreshCode(actor,staff.authorizedActivationFactor(actor,session),code))
            throw failure(HttpStatus.FORBIDDEN,"MFA_REQUIRED");
    }
    private void throttle(UUID actor,String source) {
        if (!identity.allowMutation("teacher-activation",actor,source,12,60))
            throw failure(HttpStatus.TOO_MANY_REQUESTS,"RATE_LIMITED");
    }
    private static ActivationFailure failure(HttpStatus status,String code) { return new ActivationFailure(status,code); }
    private record Target(UUID applicant,String status,long version,UUID review) {}
    record ActivationView(UUID applicationId,long applicationVersion,ProfileView profile) {}
    record ProfileView(UUID id,String status,long version,String displayName,String headline,String biography,String qualificationsSummary,
                       Integer yearsExperience,List<String> subjects,List<String> languages,OffsetDateTime activatedAt,
                       OffsetDateTime revokedAt,String revocationReason,boolean stagingOnly,boolean publicVisible) {
        @Override public String toString() { return "ProfileView[redacted]"; }
    }
    static final class ActivationFailure extends RuntimeException {
        final HttpStatus status; final String code;
        ActivationFailure(HttpStatus status,String code) { this.status=status; this.code=code; }
    }
}
