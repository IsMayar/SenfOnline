package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.audit.SecurityAudit;
import com.senfonline.identity.internal.registration.RegistrationRateLimiter;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnExpression("${senfonline.sessions.enabled:false} && ${senfonline.staff-mfa.enabled:false} && ${senfonline.admin-accounts.enabled:false}")
class AdminAccountService {
    private static final Set<String> STAFF_ROLES = Set.of("TEACHER_REVIEWER", "MODERATOR", "SUPPORT", "AUDITOR");
    private static final Set<String> SUSPEND_REASONS = Set.of("POLICY_VIOLATION", "ACCOUNT_SECURITY", "USER_REQUEST");
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final StaffMfa mfa;
    private final SecurityAudit audit;
    private final RegistrationRateLimiter limiter;

    AdminAccountService(JdbcTemplate jdbc, TransactionTemplate tx, StaffMfa mfa,
                        SecurityAudit audit, RegistrationRateLimiter limiter) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.mfa = mfa;
        this.audit = audit;
        this.limiter = limiter;
    }

    enum Action {
        SUSPEND("account:suspend"), REINSTATE("account:reinstate"),
        GRANT_ROLE("staff:grant"), REMOVE_ROLE("staff:remove");
        final String permission;
        Action(String permission) { this.permission = permission; }
    }

    AccountView read(UUID actor, UUID sid, UUID target) {
        return tx.execute(status -> {
            lockAccounts(actor, target);
            authorize(actor, sid, "account:read");
            return target(actor, target);
        });
    }

    Result mutate(UUID actor, UUID sid, UUID target, Action action, long version,
                  String code, String role, String reason, String source) {
        if (!limiter.allow("admin-action-source", source, 30, 600)
                || !limiter.allow("admin-action-account", actor.toString(), 12, 600)) {
            throw new SessionThrottledException();
        }
        return tx.execute(status -> {
            lockAccounts(actor, target);
            UUID factor = authorize(actor, sid, action.permission);
            // Consumed MFA steps are committed even for a stale/invalid target.
            if (!factor.equals(mfa.consume(actor, code))) return Result.error(HttpStatus.FORBIDDEN, "MFA_REQUIRED");
            AccountView account;
            try { account = target(actor, target); }
            catch (AdminFailure failure) { return Result.error(failure.status, failure.code); }
            if (account.version() != version) return Result.error(HttpStatus.CONFLICT, "STALE_ACCOUNT");
            SecurityAudit.Event event;
            switch (action) {
                case SUSPEND -> {
                    if (role != null || reason == null || !SUSPEND_REASONS.contains(reason))
                        return Result.error(HttpStatus.BAD_REQUEST, "INVALID_ACTION");
                    if (!"ACTIVE".equals(account.status())) return Result.error(HttpStatus.CONFLICT, "INVALID_ACCOUNT_STATE");
                    setStatus(target, "SUSPENDED");
                    // Treat a suspended account's existing factor as untrusted until reviewed enrollment.
                    jdbc.update("""
                            UPDATE staff_mfa_factors SET revoked_at = CURRENT_TIMESTAMP
                            WHERE user_id = ? AND revoked_at IS NULL
                            """, target);
                    event = SecurityAudit.Event.ACCOUNT_SUSPENDED;
                }
                case REINSTATE -> {
                    if (role != null || !"REVIEW_COMPLETED".equals(reason))
                        return Result.error(HttpStatus.BAD_REQUEST, "INVALID_ACTION");
                    if (!"SUSPENDED".equals(account.status()) || !account.emailVerified())
                        return Result.error(HttpStatus.CONFLICT, "INVALID_ACCOUNT_STATE");
                    setStatus(target, "ACTIVE");
                    event = SecurityAudit.Event.ACCOUNT_REINSTATED;
                }
                case GRANT_ROLE -> {
                    if (reason != null || role == null || !STAFF_ROLES.contains(role))
                        return Result.error(HttpStatus.BAD_REQUEST, "INVALID_ROLE");
                    if (!"ACTIVE".equals(account.status()) || !account.emailVerified() || account.roles().contains(role))
                        return Result.error(HttpStatus.CONFLICT, "INVALID_ACCOUNT_STATE");
                    // Enrollment is a separately reviewed operator workflow; never create a factor here.
                    if (!Boolean.TRUE.equals(jdbc.queryForObject("""
                            SELECT EXISTS(SELECT 1 FROM staff_mfa_factors WHERE user_id = ? AND revoked_at IS NULL)
                            """, Boolean.class, target))) return Result.error(HttpStatus.CONFLICT, "FACTOR_REQUIRED");
                    jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?,?)", target, role);
                    bumpVersion(target);
                    event = SecurityAudit.Event.STAFF_ROLE_GRANTED;
                }
                case REMOVE_ROLE -> {
                    if (reason != null || role == null || !STAFF_ROLES.contains(role))
                        return Result.error(HttpStatus.BAD_REQUEST, "INVALID_ROLE");
                    if (!account.roles().contains(role)) return Result.error(HttpStatus.CONFLICT, "INVALID_ACCOUNT_STATE");
                    jdbc.update("DELETE FROM user_roles WHERE user_id = ? AND role = ?", target, role);
                    // Last staff privilege removed: invalidate factor as well as sessions.
                    if (!mfa.required(target)) jdbc.update("""
                            UPDATE staff_mfa_factors SET revoked_at = CURRENT_TIMESTAMP
                            WHERE user_id = ? AND revoked_at IS NULL
                            """, target);
                    bumpVersion(target);
                    event = SecurityAudit.Event.STAFF_ROLE_REMOVED;
                }
                default -> throw new IllegalStateException("Unknown action");
            }
            // No prior token or session may resurrect, including after reinstatement.
            jdbc.update("UPDATE auth_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL", target);
            jdbc.update("""
                    UPDATE verification_tokens SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, target);
            jdbc.update("""
                    UPDATE guardian_pairing_codes SET invalidated_at = CURRENT_TIMESTAMP
                    WHERE student_user_id = ? AND used_at IS NULL AND invalidated_at IS NULL
                    """, target);
            audit.recordAdmin(event, actor, target, role, reason);
            return Result.ok(target(actor, target));
        });
    }

    private void lockAccounts(UUID actor, UUID target) {
        // Deterministic row-lock ordering for concurrent administrator operations.
        jdbc.query("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",
                (rs, row) -> rs.getObject(1, UUID.class), actor, target);
    }

    private UUID authorize(UUID actor, UUID sid, String permission) {
        List<UUID> factors = jdbc.query("""
                SELECT s.mfa_factor_id FROM auth_sessions s JOIN users u ON u.id = s.user_id
                  JOIN staff_mfa_factors f ON f.id = s.mfa_factor_id AND f.user_id = u.id
                WHERE s.id = ? AND u.id = ? AND u.status = 'ACTIVE' AND u.email_verified_at IS NOT NULL
                  AND s.revoked_at IS NULL AND s.expires_at > CURRENT_TIMESTAMP AND f.revoked_at IS NULL
                  AND EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role = ur.role
                             WHERE ur.user_id = u.id AND ur.role = 'ADMIN' AND rp.permission = ?)
                """, (rs, row) -> rs.getObject(1, UUID.class), sid, actor, permission);
        if (factors.size() != 1 || !mfa.permitsSession(actor, factors.getFirst()))
            throw new AdminFailure(HttpStatus.FORBIDDEN, "FORBIDDEN");
        return factors.getFirst();
    }

    private AccountView target(UUID actor, UUID target) {
        if (actor.equals(target)) throw new AdminFailure(HttpStatus.FORBIDDEN, "PROTECTED_ACCOUNT");
        List<String> roles = jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ? ORDER BY role", String.class, target);
        if (roles.contains("ADMIN")) throw new AdminFailure(HttpStatus.FORBIDDEN, "PROTECTED_ACCOUNT");
        List<AccountView> rows = jdbc.query("""
                SELECT id,status,email_verified_at,eligibility_state,version FROM users WHERE id = ?
                """, (rs, row) -> new AccountView(rs.getObject(1, UUID.class), rs.getString(2),
                        rs.getObject(3) != null, rs.getString(4), rs.getLong(5), roles), target);
        if (rows.isEmpty()) throw new AdminFailure(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND");
        return rows.getFirst();
    }

    private void setStatus(UUID target, String status) {
        jdbc.update("UPDATE users SET status = ?, version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                status, target);
    }
    private void bumpVersion(UUID target) {
        jdbc.update("UPDATE users SET version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?", target);
    }

    record AccountView(UUID id, String status, boolean emailVerified, String eligibilityState, long version, List<String> roles) {}
    record Result(AccountView account, HttpStatus status, String code) {
        static Result ok(AccountView account) { return new Result(account, HttpStatus.OK, null); }
        static Result error(HttpStatus status, String code) { return new Result(null, status, code); }
    }
    static final class AdminFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        AdminFailure(HttpStatus status, String code) { this.status = status; this.code = code; }
    }
}
