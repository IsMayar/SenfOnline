package com.senfonline.catalog.internal.course;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.TeachingAdministrationAuthorization;
import com.senfonline.teacher.TeacherCourseAccess;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import static com.senfonline.catalog.internal.course.CourseDraftService.fail;

@Service
@ConditionalOnExpression("${senfonline.course-management.enabled:false} && ${senfonline.course-review.enabled:false} && ${senfonline.teacher-review.enabled:false}")
class CourseReviewService {
    private static final Set<String> REVIEW_STATES=Set.of("SUBMITTED","APPROVED","REJECTED","CHANGES_REQUESTED","PUBLISHED");
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final CourseDraftService drafts;
    private final TeacherCourseAccess teachers;
    private final TeachingAdministrationAuthorization staff;
    private final AccountSessionAccess limits;

    CourseReviewService(JdbcTemplate jdbc,TransactionTemplate tx,CourseDraftService drafts,
                        TeacherCourseAccess teachers,TeachingAdministrationAuthorization staff,AccountSessionAccess limits) {
        this.jdbc=jdbc;this.tx=tx;this.drafts=drafts;this.teachers=teachers;this.staff=staff;this.limits=limits;
    }

    CourseDraftService.Detail submit(UUID owner,UUID session,UUID id,long version,String source) {
        throttle("course-submit",owner,source,30,150);
        return tx.execute(status->{
            UUID profile=drafts.authorize(owner,session);
            var course=drafts.detail(profile,id);
            checkVersion(course,version);
            if(!Set.of("DRAFT","CHANGES_REQUESTED").contains(course.status()))
                throw fail(HttpStatus.CONFLICT,"COURSE_NOT_SUBMITTABLE");
            requireComplete(course);
            transition(id,version,course.status(),"SUBMITTED");
            return drafts.detail(profile,id);
        });
    }

    Page queue(UUID actor,UUID session,String filter,int limit,int offset) {
        if(!REVIEW_STATES.contains(filter)||limit<1||limit>100||offset<0||offset>10000)
            throw fail(HttpStatus.BAD_REQUEST,"INVALID_PAGE");
        return tx.execute(status->{
            staff.lockParticipants(actor,null);
            requireReviewer(actor,session);
            var rows=jdbc.query("""
                    SELECT c.id,c.title,c.status,c.version,c.submitted_at FROM courses c
                    JOIN teacher_profiles p ON p.id=c.teacher_profile_id JOIN users u ON u.id=p.teacher_user_id
                    WHERE c.status=? AND c.synthetic_only AND NOT c.public_visible AND p.synthetic_only AND p.teacher_user_id<>? AND u.email_normalized LIKE '%@example.invalid'
                    ORDER BY c.submitted_at,c.id LIMIT ? OFFSET ?
                    """,(rs,row)->new QueueItem(rs.getObject(1,UUID.class),rs.getString(2),rs.getString(3),
                    rs.getLong(4),rs.getObject(5,OffsetDateTime.class)),filter,actor,limit+1,offset);
            return new Page(List.copyOf(rows.subList(0,Math.min(limit,rows.size()))),
                    rows.size()>limit&&offset+limit<=10000?offset+limit:null);
        });
    }

    CourseDraftService.Detail read(UUID actor,UUID session,UUID id) {
        return tx.execute(status->{
            Target target=lockTarget(actor,session,id);
            return reviewedDetail(target,id);
        });
    }

    CourseDraftService.Detail decide(UUID actor,UUID session,UUID id,long version,String decision,String reason,String code,String source) {
        throttle("course-review",actor,source,12,60);
        if(!validReason(decision,reason))throw fail(HttpStatus.BAD_REQUEST,"INVALID_DECISION");
        return tx.execute(status->{
            Target target=lockTarget(actor,session,id);
            var current=reviewedDetail(target,id);
            checkVersion(current,version);
            String required=decision.equals("PUBLISHED")?"APPROVED":"SUBMITTED";
            if(!required.equals(current.status()))throw fail(HttpStatus.CONFLICT,"COURSE_NOT_REVIEWABLE");
            if(Set.of("APPROVED","PUBLISHED").contains(decision)) {
                if(!staff.eligibleSyntheticApplicant(target.owner())||
                        !target.profile().equals(teachers.lockApprovedProfile(target.owner())))
                    throw fail(HttpStatus.CONFLICT,"COURSE_TEACHER_NOT_ELIGIBLE");
                requireComplete(current);
            }
            // Publication requires an exact approval of the current immutable course version.
            if(decision.equals("PUBLISHED")&&!Boolean.TRUE.equals(jdbc.queryForObject("""
                    SELECT EXISTS(SELECT 1 FROM course_review_events WHERE course_id=? AND reviewed_version=? AND decision='APPROVED')
                    """,Boolean.class,id,version-1)))
                throw fail(HttpStatus.CONFLICT,"COURSE_APPROVAL_REQUIRED");
            if(!staff.consumeFreshCode(actor,target.factor(),code))throw fail(HttpStatus.FORBIDDEN,"MFA_REQUIRED");
            transition(id,version,required,decision);
            jdbc.update("""
                    INSERT INTO course_review_events(id,course_id,reviewer_user_id,reviewed_version,decision,reason_code)
                    VALUES (?,?,?,?,?,?)
                    """,UUID.randomUUID(),id,actor,version,decision,reason);
            return drafts.detail(target.profile(),id);
        });
    }

    private Target lockTarget(UUID actor,UUID session,UUID id) {
        var targets=jdbc.query("""
                SELECT c.teacher_profile_id,p.teacher_user_id FROM courses c JOIN teacher_profiles p ON p.id=c.teacher_profile_id JOIN users u ON u.id=p.teacher_user_id
                WHERE c.id=? AND c.status<>'DRAFT' AND c.synthetic_only AND NOT c.public_visible AND p.synthetic_only AND u.email_normalized LIKE '%@example.invalid'
                """,(rs,row)->new Target(rs.getObject(1,UUID.class),rs.getObject(2,UUID.class),null),id);
        Target target=targets.isEmpty()?null:targets.getFirst();
        // Match existing staff lock order, then any active teacher profile and course row.
        staff.lockParticipants(actor,target==null?null:target.owner());
        UUID factor=requireReviewer(actor,session);
        if(target==null||!Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM users WHERE id=? AND email_normalized LIKE '%@example.invalid')",Boolean.class,target.owner())))
            throw fail(HttpStatus.NOT_FOUND,"COURSE_NOT_FOUND");
        if(actor.equals(target.owner()))throw fail(HttpStatus.FORBIDDEN,"SELF_REVIEW_FORBIDDEN");
        return new Target(target.profile(),target.owner(),factor);
    }

    private CourseDraftService.Detail reviewedDetail(Target target,UUID id) {
        var course=drafts.detail(target.profile(),id);
        if(!REVIEW_STATES.contains(course.status()))throw fail(HttpStatus.NOT_FOUND,"COURSE_NOT_FOUND");
        return course;
    }

    private UUID requireReviewer(UUID actor,UUID session) {
        UUID factor=staff.authorizedCourseReviewFactor(actor,session);
        if(factor==null)throw fail(HttpStatus.FORBIDDEN,"FORBIDDEN");
        return factor;
    }

    private void requireComplete(CourseDraftService.Detail course) {
        if(course.description()==null||course.description().isBlank()||course.learningObjectives().isEmpty()||course.languages().isEmpty())
            throw fail(HttpStatus.CONFLICT,"COURSE_INCOMPLETE");
        drafts.requireActiveTaxonomy(course.categoryCode(),course.subjectCode());
    }

    private void transition(UUID id,long version,String from,String to) {
        int changed=jdbc.update("""
                UPDATE courses SET status=?,version=version+1,updated_at=CURRENT_TIMESTAMP,
                    submitted_at=CASE WHEN ?='SUBMITTED' THEN CURRENT_TIMESTAMP ELSE submitted_at END,
                    published_at=CASE WHEN ?='PUBLISHED' THEN CURRENT_TIMESTAMP ELSE published_at END
                WHERE id=? AND version=? AND status=? AND synthetic_only AND NOT public_visible
                """,to,to,to,id,version,from);
        if(changed!=1)throw fail(HttpStatus.CONFLICT,"STALE_COURSE");
    }
    private void throttle(String scope,UUID user,String source,int accountLimit,int sourceLimit) {
        if(!limits.allowMutation(scope,user,source,accountLimit,sourceLimit))throw fail(HttpStatus.TOO_MANY_REQUESTS,"RATE_LIMITED");
    }
    private static void checkVersion(CourseDraftService.Detail course,long version) {
        if(course.version()!=version)throw fail(HttpStatus.CONFLICT,"STALE_COURSE");
    }
    private static boolean validReason(String decision,String reason) {
        return switch(decision) {
            case "APPROVED" -> "CONTENT_ACCEPTED".equals(reason);
            case "REJECTED" -> Set.of("POLICY_VIOLATION","CONTENT_UNSUITABLE").contains(reason);
            case "CHANGES_REQUESTED" -> Set.of("DESCRIPTION_INCOMPLETE","OBJECTIVES_UNCLEAR","CONTENT_NEEDS_REVISION").contains(reason);
            case "PUBLISHED" -> "APPROVED_FOR_STAGING".equals(reason);
            default -> false;
        };
    }
    private record Target(UUID profile,UUID owner,UUID factor) {}
    record QueueItem(UUID id,String title,String status,long version,OffsetDateTime submittedAt) {}
    record Page(List<QueueItem> items,Integer nextOffset) {}
}
