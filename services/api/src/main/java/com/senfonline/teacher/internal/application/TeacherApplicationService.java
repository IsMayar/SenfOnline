package com.senfonline.teacher.internal.application;

import com.senfonline.identity.AccountSessionAccess;
import com.senfonline.identity.AccountStatus;
import com.senfonline.teacher.TeacherApplicationPolicy;
import com.senfonline.teacher.TeacherApplicationStatus;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import static com.senfonline.teacher.TeacherApplicationStatus.*;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.teacher-applications.enabled:false}")
class TeacherApplicationService {
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final AccountSessionAccess identity;

    TeacherApplicationService(JdbcTemplate jdbc, TransactionTemplate tx, AccountSessionAccess identity) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.identity = identity;
    }

    ApplicationView read(UUID user, UUID session) {
        return tx.execute(status -> {
            authorize(user, session, false);
            return requireApplication(user);
        });
    }

    ApplicationView create(UUID user, UUID session, String source) {
        throttle(user, source);
        return tx.execute(status -> {
            authorize(user, session, true);
            if (find(user) != null) throw failure(HttpStatus.CONFLICT, "APPLICATION_EXISTS");
            jdbc.update("INSERT INTO teacher_applications (id, applicant_user_id) VALUES (?,?)", UUID.randomUUID(), user);
            return requireApplication(user);
        });
    }

    ApplicationView update(UUID user, UUID session, String source, DraftInput input) {
        throttle(user, source);
        String headline = clean(input.headline(), 160), bio = clean(input.biography(), 2000);
        String qualifications = clean(input.qualificationsSummary(), 2000);
        List<String> subjects = labels(input.subjects()), languages = labels(input.languages());
        if (input.yearsExperience() != null && (input.yearsExperience() < 0 || input.yearsExperience() > 80))
            throw invalid();
        return tx.execute(status -> {
            authorize(user, session, true);
            ApplicationView current = requireApplication(user);
            checkVersion(current, input.version());
            if (current.status() != DRAFT) throw failure(HttpStatus.CONFLICT, "APPLICATION_NOT_EDITABLE");
            int changed = jdbc.update("""
                    UPDATE teacher_applications SET headline=?, biography=?, qualifications_summary=?, years_experience=?,
                    version=version+1, updated_at=CURRENT_TIMESTAMP WHERE applicant_user_id=? AND version=? AND status='DRAFT'
                    """, headline, bio, qualifications, input.yearsExperience(), user, input.version());
            if (changed != 1) throw stale();
            jdbc.update("DELETE FROM teacher_application_subjects WHERE application_id=?", current.id());
            jdbc.update("DELETE FROM teacher_application_languages WHERE application_id=?", current.id());
            for (String subject : subjects) jdbc.update("INSERT INTO teacher_application_subjects VALUES (?,?)", current.id(), subject);
            for (String language : languages) jdbc.update("INSERT INTO teacher_application_languages VALUES (?,?)", current.id(), language);
            return requireApplication(user);
        });
    }

    ApplicationView transition(UUID user, UUID session, String source, long version, TeacherApplicationStatus next) {
        throttle(user, source);
        return tx.execute(status -> {
            authorize(user, session, next == SUBMITTED);
            ApplicationView current = requireApplication(user);
            checkVersion(current, version);
            if (!TeacherApplicationPolicy.mayApplicantTransition(current.status(), next))
                throw failure(HttpStatus.CONFLICT, "INVALID_APPLICATION_TRANSITION");
            if (next == SUBMITTED && (current.headline() == null || current.biography() == null
                    || current.qualificationsSummary() == null || current.yearsExperience() == null
                    || current.subjects().isEmpty() || current.languages().isEmpty()))
                throw failure(HttpStatus.BAD_REQUEST, "APPLICATION_INCOMPLETE");
            int changed = next == SUBMITTED
                    ? jdbc.update("""
                            UPDATE teacher_applications SET status='SUBMITTED', submitted_at=CURRENT_TIMESTAMP,
                            updated_at=CURRENT_TIMESTAMP, version=version+1 WHERE applicant_user_id=? AND version=? AND status='DRAFT'
                            """, user, version)
                    : jdbc.update("""
                            UPDATE teacher_applications SET status='WITHDRAWN', withdrawn_at=CURRENT_TIMESTAMP,
                            updated_at=CURRENT_TIMESTAMP, version=version+1 WHERE applicant_user_id=? AND version=?
                            AND status IN ('DRAFT','SUBMITTED')
                            """, user, version);
            if (changed != 1) throw stale();
            return requireApplication(user);
        });
    }

    private void authorize(UUID user, UUID session, boolean candidateRequired) {
        var account = identity.lockActiveAccount(user, session);
        if (account == null) throw failure(HttpStatus.UNAUTHORIZED, "INVALID_SESSION");
        // Explicit staging flag plus reserved test account domain; no real onboarding.
        if (!account.syntheticAccount()) throw failure(HttpStatus.FORBIDDEN, "SYNTHETIC_ONLY");
        if (candidateRequired && !TeacherApplicationPolicy.isCandidate(AccountStatus.ACTIVE, true,
                account.ageBand(), account.eligibility())) throw failure(HttpStatus.FORBIDDEN, "TEACHER_APPLICATION_NOT_AVAILABLE");
    }

    private ApplicationView requireApplication(UUID user) {
        var view = find(user);
        if (view == null) throw failure(HttpStatus.NOT_FOUND, "APPLICATION_NOT_FOUND");
        return view;
    }

    private ApplicationView find(UUID user) {
        // Lock order is identity account then application for every operation.
        List<ApplicationView> rows = jdbc.query("""
                SELECT a.id,a.status,a.version,a.headline,a.biography,a.qualifications_summary,a.years_experience,
                    a.created_at,a.updated_at,a.submitted_at,a.decided_at,a.withdrawn_at,r.decision_code
                FROM teacher_applications a LEFT JOIN teacher_application_reviews r
                    ON r.application_id=a.id AND r.submitted_version=a.version-1
                WHERE a.applicant_user_id=? FOR UPDATE OF a
                """, (rs,row) -> new ApplicationView(rs.getObject(1, UUID.class),
                TeacherApplicationStatus.valueOf(rs.getString(2)), rs.getLong(3), rs.getString(4),
                rs.getString(5), rs.getString(6), rs.getObject(7, Integer.class),
                List.of(), List.of(), rs.getObject(8, OffsetDateTime.class), rs.getObject(9, OffsetDateTime.class),
                rs.getObject(10, OffsetDateTime.class), rs.getObject(11, OffsetDateTime.class),
                rs.getObject(12, OffsetDateTime.class), rs.getString(13)), user);
        if (rows.isEmpty()) return null;
        var r = rows.getFirst();
        return new ApplicationView(r.id(), r.status(), r.version(), r.headline(), r.biography(), r.qualificationsSummary(),
                r.yearsExperience(), jdbc.queryForList("SELECT subject FROM teacher_application_subjects WHERE application_id=? ORDER BY subject",
                String.class, r.id()), jdbc.queryForList("SELECT language FROM teacher_application_languages WHERE application_id=? ORDER BY language",
                String.class, r.id()), r.createdAt(), r.updatedAt(), r.submittedAt(), r.decidedAt(), r.withdrawnAt(), r.decisionCode());
    }

    private void throttle(UUID user, String source) {
        if (!identity.allowMutation("teacher-application", user, source, 60, 300))
            throw failure(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
    }

    private static String clean(String raw, int max) {
        if (raw == null) return null;
        String value = raw.strip();
        if (value.length() > max || value.codePoints().anyMatch(c -> Character.isISOControl(c) && c != '\n' && c != '\t'))
            throw invalid();
        return value.isBlank() ? null : value;
    }

    private static List<String> labels(List<String> raw) {
        if (raw == null || raw.size() > 20) throw invalid();
        var normalized = new java.util.ArrayList<String>();
        var keys = new HashSet<String>();
        for (String item : raw) {
            String value = clean(item, 120);
            if (value == null || value.codePoints().anyMatch(Character::isISOControl)
                    || !keys.add(value.toLowerCase(Locale.ROOT))) throw invalid();
            normalized.add(value);
        }
        return List.copyOf(normalized);
    }

    private static void checkVersion(ApplicationView view, long version) {
        if (version < 0) throw invalid();
        if (view.version() != version) throw stale();
    }
    private static ApplicationFailure stale() { return failure(HttpStatus.CONFLICT, "STALE_APPLICATION"); }
    private static ApplicationFailure invalid() { return failure(HttpStatus.BAD_REQUEST, "INVALID_APPLICATION"); }
    private static ApplicationFailure failure(HttpStatus status, String code) { return new ApplicationFailure(status, code); }

    record DraftInput(long version, String headline, String biography, String qualificationsSummary,
                      Integer yearsExperience, List<String> subjects, List<String> languages) {
        @Override public String toString() { return "DraftInput[redacted]"; }
    }
    record ApplicationView(UUID id, TeacherApplicationStatus status, long version, String headline, String biography,
                           String qualificationsSummary, Integer yearsExperience, List<String> subjects, List<String> languages,
                           OffsetDateTime createdAt, OffsetDateTime updatedAt, OffsetDateTime submittedAt,
                           OffsetDateTime decidedAt, OffsetDateTime withdrawnAt, String decisionCode) {
        @Override public String toString() { return "ApplicationView[redacted]"; }
    }
    static final class ApplicationFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        ApplicationFailure(HttpStatus status, String code) { this.status = status; this.code = code; }
    }
}
