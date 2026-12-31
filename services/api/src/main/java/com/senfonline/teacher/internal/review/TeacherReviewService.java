package com.senfonline.teacher.internal.review;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.Role;
import com.senfonline.identity.TeachingAdministrationAuthorization;
import com.senfonline.teacher.TeacherApplicationPolicy;
import com.senfonline.teacher.TeacherApplicationStatus;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import static com.senfonline.teacher.TeacherApplicationStatus.*;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false} && ${senfonline.teacher-applications.enabled:false} && ${senfonline.teacher-review.enabled:false}")
class TeacherReviewService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final TeachingAdministrationAuthorization authorization;
    private final AccountSessionAccess limits;

    TeacherReviewService(JdbcTemplate jdbc, TransactionTemplate tx, TeachingAdministrationAuthorization authorization,
                         AccountSessionAccess limits) {
        this.jdbc=jdbc; this.tx=tx; this.authorization=authorization; this.limits=limits;
    }

    QueueView queue(UUID actor, UUID session, int limit, int offset, TeacherApplicationStatus filter) {
        if (limit < 1 || limit > 100 || offset < 0 || offset > 10000 || !Set.of(SUBMITTED, APPROVED, REJECTED).contains(filter)) throw fail(HttpStatus.BAD_REQUEST,"INVALID_PAGE");
        return tx.execute(status -> {
            authorization.lockParticipants(actor, null);
            requireReviewer(actor,session);
            // Read-only identity join limits discovery to reserved synthetic accounts.
            List<QueueItem> rows = jdbc.query("""
                    SELECT a.id,a.headline,a.version,a.submitted_at,a.status FROM teacher_applications a
                    JOIN users u ON u.id=a.applicant_user_id
                    WHERE a.status=? AND a.applicant_user_id<>? AND u.email_normalized LIKE '%@example.invalid'
                    ORDER BY a.submitted_at,a.id LIMIT ? OFFSET ?
                    """,(rs,row) -> new QueueItem(rs.getObject(1,UUID.class),rs.getString(2),rs.getLong(3),
                    rs.getObject(4,OffsetDateTime.class),TeacherApplicationStatus.valueOf(rs.getString(5))),filter.name(),actor,limit+1,offset);
            boolean more=rows.size()>limit;
            return new QueueView(List.copyOf(rows.subList(0,Math.min(limit,rows.size()))),more && offset+limit<=10000 ? offset+limit : null);
        });
    }

    ReviewView read(UUID actor, UUID session, UUID id) {
        return tx.execute(status -> {
            UUID applicant=lockAndAuthorize(actor,session,id);
            return view(id,applicant);
        });
    }

    ReviewView decide(UUID actor, UUID session, UUID id, long version, String code,
                      TeacherApplicationStatus decision, String reason, String source) {
        if (!limits.allowMutation("teacher-review",actor,source,12,60)) throw fail(HttpStatus.TOO_MANY_REQUESTS,"RATE_LIMITED");
        if (!(decision==APPROVED && "QUALIFICATIONS_ACCEPTED".equals(reason))
                && !(decision==REJECTED && Set.of("QUALIFICATIONS_INSUFFICIENT","INELIGIBLE","INFORMATION_INCOMPLETE").contains(reason)))
            throw fail(HttpStatus.BAD_REQUEST,"INVALID_DECISION");
        return tx.execute(status -> {
            UUID applicant=lockAndAuthorize(actor,session,id);
            UUID factor=requireReviewer(actor,session);
            ReviewView current=view(id,applicant);
            if (current.version()!=version) throw fail(HttpStatus.CONFLICT,"STALE_APPLICATION");
            if (current.status()!=SUBMITTED) throw fail(HttpStatus.CONFLICT,"APPLICATION_NOT_SUBMITTED");
            if (decision==APPROVED && (!authorization.eligibleSyntheticApplicant(applicant)
                    || current.subjects().isEmpty() || current.languages().isEmpty()))
                throw fail(HttpStatus.CONFLICT,"APPLICATION_NOT_ELIGIBLE");
            boolean fresh=authorization.consumeFreshCode(actor,factor,code);
            if (!TeacherApplicationPolicy.mayAdminReview(Set.of(Role.ADMIN),fresh,actor,applicant,current.status(),decision))
                throw fail(HttpStatus.FORBIDDEN,"MFA_REQUIRED");
            int changed=jdbc.update("""
                    UPDATE teacher_applications SET status=?,decided_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP,
                        version=version+1 WHERE id=? AND applicant_user_id=? AND version=? AND status='SUBMITTED'
                    """,decision.name(),id,applicant,version);
            if (changed!=1) throw fail(HttpStatus.CONFLICT,"STALE_APPLICATION");
            jdbc.update("""
                    INSERT INTO teacher_application_reviews (id,application_id,applicant_user_id,reviewer_user_id,
                        submitted_version,decision,decision_code) VALUES (?,?,?,?,?,?,?)
                    """,UUID.randomUUID(),id,applicant,actor,version,decision.name(),reason);
            authorization.recordDecision(actor,decision==APPROVED);
            return view(id,applicant);
        });
    }

    private UUID lockAndAuthorize(UUID actor, UUID session, UUID id) {
        List<UUID> owners=jdbc.query("""
                SELECT a.applicant_user_id FROM teacher_applications a JOIN users u ON u.id=a.applicant_user_id
                WHERE a.id=? AND u.email_normalized LIKE '%@example.invalid'
                """,(rs,row)->rs.getObject(1,UUID.class),id);
        UUID applicant=owners.isEmpty()?null:owners.getFirst();
        authorization.lockParticipants(actor,applicant);
        requireReviewer(actor,session);
        if (applicant==null) throw fail(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND");
        if (actor.equals(applicant)) throw fail(HttpStatus.FORBIDDEN,"SELF_REVIEW_FORBIDDEN");
        return applicant;
    }

    private UUID requireReviewer(UUID actor, UUID session) {
        UUID factor=authorization.authorizedFactor(actor,session);
        if (factor==null) throw fail(HttpStatus.FORBIDDEN,"FORBIDDEN");
        return factor;
    }

    private ReviewView view(UUID id, UUID applicant) {
        List<ReviewView> rows=jdbc.query("""
                SELECT a.id,a.status,a.version,a.headline,a.biography,a.qualifications_summary,a.years_experience,
                    a.submitted_at,a.decided_at,r.decision_code
                FROM teacher_applications a JOIN users u ON u.id=a.applicant_user_id
                LEFT JOIN teacher_application_reviews r ON r.application_id=a.id AND r.submitted_version=a.version-1
                WHERE a.id=? AND a.applicant_user_id=? AND u.email_normalized LIKE '%@example.invalid'
                    AND a.status IN ('SUBMITTED','APPROVED','REJECTED') FOR UPDATE OF a
                """,(rs,row)->new ReviewView(rs.getObject(1,UUID.class),TeacherApplicationStatus.valueOf(rs.getString(2)),
                rs.getLong(3),rs.getString(4),rs.getString(5),rs.getString(6),rs.getObject(7,Integer.class),
                List.of(),List.of(),rs.getObject(8,OffsetDateTime.class),rs.getObject(9,OffsetDateTime.class),rs.getString(10),true),id,applicant);
        if (rows.isEmpty()) throw fail(HttpStatus.NOT_FOUND,"APPLICATION_NOT_FOUND");
        var r=rows.getFirst();
        return new ReviewView(r.id(),r.status(),r.version(),r.headline(),r.biography(),r.qualificationsSummary(),r.yearsExperience(),
                jdbc.queryForList("SELECT subject FROM teacher_application_subjects WHERE application_id=? ORDER BY subject",String.class,id),
                jdbc.queryForList("SELECT language FROM teacher_application_languages WHERE application_id=? ORDER BY language",String.class,id),
                r.submittedAt(),r.decidedAt(),r.decisionCode(),true);
    }

    private static ReviewFailure fail(HttpStatus status,String code) { return new ReviewFailure(status,code); }
    record QueueItem(UUID id,String headline,long version,OffsetDateTime submittedAt,TeacherApplicationStatus status) {}
    record QueueView(List<QueueItem> items,Integer nextOffset) {}
    record ReviewView(UUID id,TeacherApplicationStatus status,long version,String headline,String biography,
                      String qualificationsSummary,Integer yearsExperience,List<String> subjects,List<String> languages,
                      OffsetDateTime submittedAt,OffsetDateTime decidedAt,String decisionCode,boolean stagingOnly) {
        @Override public String toString() { return "ReviewView[redacted]"; }
    }
    static final class ReviewFailure extends RuntimeException {
        final HttpStatus status; final String code;
        ReviewFailure(HttpStatus status,String code) { this.status=status;this.code=code; }
    }
}
