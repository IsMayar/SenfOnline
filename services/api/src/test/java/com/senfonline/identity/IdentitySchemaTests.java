package com.senfonline.identity;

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
class IdentitySchemaTests {
    @Autowired
    JdbcTemplate jdbc;

    private UUID createPending(String email) {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users (id, email_normalized, password_hash, display_name) VALUES (?, ?, ?, ?)",
                id, email, "synthetic-test-hash", "Synthetic learner");
        return id;
    }

    @Test
    void newAccountDefaultsAreFailClosed() {
        UUID id = createPending("pending@example.invalid");
        assertThat(jdbc.queryForMap("SELECT status, eligibility_state, locale, theme_preference, age_band FROM users WHERE id = ?", id))
                .containsEntry("status", "PENDING_VERIFICATION")
                .containsEntry("eligibility_state", "PENDING")
                .containsEntry("locale", "en")
                .containsEntry("theme_preference", "SYSTEM")
                .containsEntry("age_band", "UNKNOWN");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_roles WHERE user_id = ?", Long.class, id))
                .isZero();
    }

    @Test
    void seededProfilePermissionsAreLimitedAndThemeIsConstrained() {
        assertThat(jdbc.queryForList("SELECT DISTINCT permission FROM role_permissions WHERE role <> 'ADMIN' ORDER BY permission", String.class))
                .containsExactly("course:draft:manage", "profile:read", "profile:write", "teacher:profile:read");
        assertThat(jdbc.queryForList("SELECT permission FROM role_permissions WHERE role = 'ADMIN' ORDER BY permission", String.class))
                .containsExactly("account:read", "account:reinstate", "account:suspend", "course:review", "guardian:review", "profile:read", "profile:write", "staff:grant", "staff:remove", "teacher:activate", "teacher:review");
        UUID id = createPending("invalid-theme@example.invalid");
        assertThatThrownBy(() -> jdbc.update("UPDATE users SET theme_preference = 'INVALID' WHERE id = ?", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void duplicateCanonicalEmailRejected() {
        createPending("duplicate@example.invalid");
        assertThatThrownBy(() -> createPending("duplicate@example.invalid"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void cannotActivateUnverifiedAccount() {
        UUID id = createPending("unverified@example.invalid");
        assertThatThrownBy(() -> jdbc.update("UPDATE users SET status = 'ACTIVE' WHERE id = ?", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void unknownRoleRejected() {
        UUID id = createPending("role@example.invalid");
        assertThatThrownBy(() -> jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'UNKNOWN')", id))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void selfGuardianLinkRejected() {
        UUID id = createPending("guardian@example.invalid");
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO guardian_links (id, guardian_user_id, student_user_id) VALUES (?, ?, ?)",
                UUID.randomUUID(), id, id)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void plaintextTokenRejected() {
        UUID id = createPending("token@example.invalid");
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO verification_tokens (id, user_id, purpose, token_hash, expires_at) " +
                "VALUES (?, ?, 'VERIFY_EMAIL', 'not-a-token-hash', CURRENT_TIMESTAMP + INTERVAL '1 hour')",
                UUID.randomUUID(), id)).isInstanceOf(DataIntegrityViolationException.class);
    }
}
