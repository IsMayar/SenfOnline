package com.senfonline.identity.internal.audit;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Minimal audit events, written inside the caller's transaction. No secrets or free text. */
@Component
public class SecurityAudit {
    public enum Event {
        STAFF_LOGIN_SUCCEEDED, STAFF_LOGIN_DENIED, PASSWORD_RESET, PASSWORD_CHANGED, SESSION_REVOKED
    }

    private final JdbcTemplate jdbc;
    SecurityAudit(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void record(Event event, UUID user) {
        jdbc.update("INSERT INTO security_audit_events (id,event_type,user_id) VALUES (?,?,?)",
                UUID.randomUUID(), event.name(), user);
    }
}
