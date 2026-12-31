package com.senfonline.identity;

import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import java.util.List;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Narrow identity boundary for authenticated domain operations. */
@Service
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
public class AccountSessionAccess {
    private final JdbcTemplate jdbc;
    private final RegistrationRateLimiter limiter;

    AccountSessionAccess(JdbcTemplate jdbc, RegistrationRateLimiter limiter) {
        this.jdbc = jdbc;
        this.limiter = limiter;
    }

    /** Caller must retain the transaction until its read or write completes. */
    @Transactional(propagation = Propagation.MANDATORY)
    public AccountSnapshot lockActiveAccount(UUID user, UUID session) {
        List<AccountSnapshot> accounts = jdbc.query("""
                SELECT age_band, eligibility_state, email_normalized FROM users
                WHERE id = ? AND status = 'ACTIVE' AND email_verified_at IS NOT NULL FOR UPDATE
                """, (rs, row) -> new AccountSnapshot(AgeBand.valueOf(rs.getString(1)),
                EligibilityState.valueOf(rs.getString(2)), rs.getString(3).endsWith("@example.invalid")), user);
        if (accounts.isEmpty() || !Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE id = ? AND user_id = ?
                    AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP)
                """, Boolean.class, session, user))) return null;
        return accounts.getFirst();
    }

    /** Caller must already hold the account lock from lockActiveAccount. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean hasTeacherProfilePermission(UUID user) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                    WHERE ur.user_id=? AND ur.role='TEACHER' AND rp.permission='teacher:profile:read')
                """,Boolean.class,user));
    }

    /** Caller must hold the account lock. Profile access alone is insufficient for course writes. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean hasCourseDraftPermission(UUID user) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role=ur.role
                    WHERE ur.user_id=? AND ur.role='TEACHER' AND rp.permission='course:draft:manage')
                """,Boolean.class,user));
    }

    /** Scope and limits must come from trusted server code, never a request body. */
    public boolean allowMutation(String scope, UUID user, String source, int accountLimit, int sourceLimit) {
        return limiter.allow(scope + "-source", source, sourceLimit, 600)
                && limiter.allow(scope + "-account", user.toString(), accountLimit, 600);
    }

    public record AccountSnapshot(AgeBand ageBand, EligibilityState eligibility, boolean syntheticAccount) {}
}
