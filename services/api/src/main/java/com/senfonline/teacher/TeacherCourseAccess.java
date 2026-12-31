package com.senfonline.teacher;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.AccountStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Teacher module boundary: authorization remains valid until the caller's transaction ends. */
@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.teacher-activation.enabled:false} && ${senfonline.course-management.enabled:false}")
public class TeacherCourseAccess {
    private final JdbcTemplate jdbc;
    private final AccountSessionAccess identity;

    TeacherCourseAccess(JdbcTemplate jdbc, AccountSessionAccess identity) {
        this.jdbc=jdbc;
        this.identity=identity;
    }

    @Transactional(propagation=Propagation.MANDATORY)
    public Result lockCourseTeacher(UUID user, UUID session) {
        var account=identity.lockActiveAccount(user,session);
        if(account==null) return new Result(Access.INVALID_SESSION,null);
        if(!account.syntheticAccount() || !TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE,true,
                account.ageBand(),account.eligibility()) || !identity.hasCourseDraftPermission(user))
            return new Result(Access.FORBIDDEN,null);
        UUID profile=lockApprovedProfile(user);
        return profile==null?new Result(Access.FORBIDDEN,null):new Result(Access.AUTHORIZED,profile);
    }

    /** Caller must hold the owner account lock and validate current eligibility. */
    @Transactional(propagation=Propagation.MANDATORY)
    public UUID lockApprovedProfile(UUID user) {
        if(!identity.hasCourseDraftPermission(user))return null;
        // Lock order matches teacher activation/revocation: identity before profile.
        List<UUID> profiles=jdbc.query("""
                SELECT p.id FROM teacher_profiles p
                JOIN teacher_applications a ON a.id=p.application_id AND a.applicant_user_id=p.teacher_user_id
                JOIN teacher_application_reviews r ON r.id=p.review_id AND r.application_id=a.id AND r.applicant_user_id=p.teacher_user_id
                WHERE p.teacher_user_id=? AND p.status='ACTIVE' AND p.synthetic_only
                    AND a.status='APPROVED' AND r.decision='APPROVED' AND r.submitted_version=a.version-1
                FOR UPDATE OF p
                """,(rs,row)->rs.getObject(1,UUID.class),user);
        return profiles.size()==1?profiles.getFirst():null;
    }

    public enum Access { AUTHORIZED, INVALID_SESSION, FORBIDDEN }
    public record Result(Access access, UUID profileId) {}
}
