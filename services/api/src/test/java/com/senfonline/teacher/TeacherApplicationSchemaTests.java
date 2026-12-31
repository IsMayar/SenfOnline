package com.senfonline.teacher;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Transactional
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class TeacherApplicationSchemaTests {
    @Autowired JdbcTemplate jdbc;

    private UUID user() {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users (id,email_normalized,password_hash,display_name) VALUES (?,?,?,?)",
                id, id + "@example.invalid", "synthetic-test-hash", "Synthetic user");
        return id;
    }

    private UUID application(UUID user) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO teacher_applications (id,applicant_user_id) VALUES (?,?)", id, user);
        return id;
    }

    private void review(UUID application, UUID applicant, UUID reviewer) {
        jdbc.update("""
                INSERT INTO teacher_application_reviews
                (id,application_id,applicant_user_id,reviewer_user_id,submitted_version,decision,decision_code)
                VALUES (?,?,?,?,1,'APPROVED','QUALIFICATIONS_ACCEPTED')
                """, UUID.randomUUID(), application, applicant, reviewer);
    }

    @Test
    void draftHasNoTeachingRole() {
        UUID applicant = user();
        UUID id = application(applicant);
        assertThat(jdbc.queryForMap("SELECT status,version,submitted_at FROM teacher_applications WHERE id=?", id))
                .containsEntry("status", "DRAFT").containsEntry("version", 0L).containsEntry("submitted_at", null);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_roles WHERE user_id=? AND role='TEACHER'",
                Long.class, applicant)).isZero();
    }

    @Test
    void oneApplicationPerApplicant() {
        UUID applicant = user();
        application(applicant);
        assertThatThrownBy(() -> application(applicant)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void incompleteSubmissionRejected() {
        UUID id = application(user());
        assertThatThrownBy(() -> jdbc.update(
                "UPDATE teacher_applications SET status='SUBMITTED',submitted_at=CURRENT_TIMESTAMP WHERE id=?", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void selfReviewRejected() {
        UUID applicant = user();
        UUID id = application(applicant);
        assertThatThrownBy(() -> review(id, applicant, applicant)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void mismatchedApplicantRejected() {
        UUID id = application(user());
        UUID unrelated = user();
        UUID reviewer = user();
        assertThatThrownBy(() -> review(id, unrelated, reviewer)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unrestrictedLanguagesAndCaseInsensitiveUniqueness() {
        UUID id = application(user());
        jdbc.update("INSERT INTO teacher_application_languages VALUES (?,?)", id, "Japanese");
        jdbc.update("INSERT INTO teacher_application_languages VALUES (?,?)", id, "Pashto");
        assertThatThrownBy(() -> jdbc.update("INSERT INTO teacher_application_languages VALUES (?,?)", id, "japanese"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void reviewOutcomeDoesNotGrantRole() {
        UUID applicant = user();
        UUID id = application(applicant);
        UUID reviewer = user();
        jdbc.update("""
                UPDATE teacher_applications SET status='SUBMITTED', version=1,
                submitted_at=CURRENT_TIMESTAMP, headline='Math teacher', biography='Synthetic biography',
                qualifications_summary='Synthetic qualifications', years_experience=2 WHERE id=?
                """, id);
        review(id, applicant, reviewer);
        jdbc.update("UPDATE teacher_applications SET status='APPROVED',decided_at=CURRENT_TIMESTAMP,version=2 WHERE id=?", id);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_roles WHERE user_id=? AND role='TEACHER'",
                Long.class, applicant)).isZero();
        assertThatThrownBy(() -> review(id, applicant, reviewer)).isInstanceOf(DataIntegrityViolationException.class);
    }
}
