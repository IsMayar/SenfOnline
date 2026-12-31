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

    /** Scope and limits must come from trusted server code, never a request body. */
    public boolean allowMutation(String scope, UUID user, String source, int accountLimit, int sourceLimit) {
        return limiter.allow(scope + "-source", source, sourceLimit, 600)
                && limiter.allow(scope + "-account", user.toString(), accountLimit, 600);
    }

    public record AccountSnapshot(AgeBand ageBand, EligibilityState eligibility, boolean syntheticAccount) {}
}
