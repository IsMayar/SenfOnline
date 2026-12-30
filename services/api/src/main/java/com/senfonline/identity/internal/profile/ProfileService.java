package com.senfonline.identity.internal.profile;

import com.senfonline.identity.AccountPermission;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class ProfileService {
    private static final Set<String> LOCALES = Set.of("en", "fa-AF", "ps-AF", "ar");
    private static final Set<String> THEMES = Set.of("SYSTEM", "LIGHT", "DARK");
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;

    ProfileService(JdbcTemplate jdbc, TransactionTemplate tx) {
        this.jdbc = jdbc;
        this.tx = tx;
    }

    Profile read(UUID user, UUID session) {
        return tx.execute(status -> {
            lockAndAuthorize(user, session, AccountPermission.PROFILE_READ);
            return profile(user);
        });
    }

    List<String> permissions(UUID user, UUID session) {
        return tx.execute(status -> {
            lockAndCheckSession(user, session);
            // Filter to capabilities implemented and reviewed by this module.
            return Arrays.stream(AccountPermission.values())
                    .filter(permission -> hasPermission(user, permission)).map(AccountPermission::key).sorted().toList();
        });
    }

    Profile update(UUID user, UUID session, String displayName, String locale,
                   String timeZone, String theme, long expectedVersion) {
        String name = displayName.strip();
        if (name.isBlank() || name.length() > 120 || name.codePoints().anyMatch(Character::isISOControl)
                || !LOCALES.contains(locale) || !THEMES.contains(theme)
                || (!"UTC".equals(timeZone) && !ZoneId.getAvailableZoneIds().contains(timeZone))) {
            throw new ProfileFailure(HttpStatus.BAD_REQUEST, "INVALID_PROFILE", "Check profile values.");
        }
        return tx.execute(status -> {
            lockAndAuthorize(user, session, AccountPermission.PROFILE_WRITE);
            // Response includes the updated profile, so read permission is also mandatory.
            requirePermission(user, AccountPermission.PROFILE_READ);
            int changed = jdbc.update("""
                    UPDATE users SET display_name = ?, locale = ?, time_zone = ?, theme_preference = ?,
                      updated_at = CURRENT_TIMESTAMP, version = version + 1
                    WHERE id = ? AND version = ?
                    """, name, locale, timeZone, theme, user, expectedVersion);
            if (changed != 1) {
                throw new ProfileFailure(HttpStatus.CONFLICT, "STALE_PROFILE", "Reload your profile and try again.");
            }
            return profile(user);
        });
    }

    private Profile profile(UUID user) {
        return jdbc.queryForObject("""
                SELECT id, display_name, locale, time_zone, theme_preference, version
                FROM users WHERE id = ?
                """, (rs, row) -> new Profile(rs.getObject(1, UUID.class), rs.getString(2), rs.getString(3),
                        rs.getString(4), rs.getString(5), rs.getLong(6)), user);
    }

    private void lockAndCheckSession(UUID user, UUID session) {
        // Consistent lock ordering with session issuance, reset and revocation.
        List<UUID> accounts = jdbc.query("""
                SELECT id FROM users WHERE id = ? AND status = 'ACTIVE'
                  AND email_verified_at IS NOT NULL FOR UPDATE
                """, (rs, row) -> rs.getObject(1, UUID.class), user);
        if (accounts.isEmpty() || !Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM auth_sessions WHERE id = ? AND user_id = ?
                    AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP)
                """, Boolean.class, session, user))) {
            throw new ProfileFailure(HttpStatus.UNAUTHORIZED, "INVALID_SESSION", "Sign in again.");
        }
    }

    private void lockAndAuthorize(UUID user, UUID session, AccountPermission permission) {
        lockAndCheckSession(user, session);
        requirePermission(user, permission);
    }

    private void requirePermission(UUID user, AccountPermission permission) {
        if (!hasPermission(user, permission)) {
            throw new ProfileFailure(HttpStatus.FORBIDDEN, "FORBIDDEN", "Permission denied.");
        }
    }

    private boolean hasPermission(UUID user, AccountPermission permission) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM user_roles ur JOIN role_permissions rp ON rp.role = ur.role
                    WHERE ur.user_id = ? AND rp.permission = ?)
                """, Boolean.class, user, permission.key()));
    }

    record Profile(UUID id, String displayName, String locale, String timeZone, String theme, long version) {}

    static final class ProfileFailure extends RuntimeException {
        final HttpStatus status;
        final String code;
        ProfileFailure(HttpStatus status, String code, String message) {
            super(message);
            this.status = status;
            this.code = code;
        }
    }
}
