package com.senfonline.identity.internal.audit;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Minimal audit events, written inside the caller's transaction. No secrets or free text. */
@Component
public class SecurityAudit {
    public enum Event {
        STAFF_LOGIN_SUCCEEDED, STAFF_LOGIN_DENIED, PASSWORD_RESET, PASSWORD_CHANGED, SESSION_REVOKED,
        ACCOUNT_SUSPENDED, ACCOUNT_REINSTATED, STAFF_ROLE_GRANTED, STAFF_ROLE_REMOVED,
        AGE_BAND_DECLARED, GUARDIAN_LINK_REQUESTED, GUARDIAN_LINK_REVOKED,
        GUARDIAN_REVIEW_REQUESTED, GUARDIAN_REVIEW_STAGED, GUARDIAN_REVIEW_REJECTED, GUARDIAN_REVIEW_WITHDRAWN,
        TEACHER_APPLICATION_APPROVED, TEACHER_APPLICATION_REJECTED, TEACHER_ACTIVATED, TEACHER_ACTIVATION_REVOKED
    }

    private final JdbcTemplate jdbc;
    SecurityAudit(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void record(Event event, UUID user) {
        jdbc.update("INSERT INTO security_audit_events (id,event_type,user_id) VALUES (?,?,?)",
                UUID.randomUUID(), event.name(), user);
    }
    public void recordAdmin(Event event, UUID actor, UUID subject, String role, String reason) {
        jdbc.update("""
                INSERT INTO security_audit_events (id,event_type,user_id,actor_user_id,affected_role,reason_code)
                VALUES (?,?,?,?,?,?)
                """, UUID.randomUUID(), event.name(), subject, actor, role, reason);
    }
}
