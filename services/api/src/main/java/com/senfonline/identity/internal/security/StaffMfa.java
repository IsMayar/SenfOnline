package com.senfonline.identity.internal.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Staff verification only. Provisioning/recovery are deliberately not public endpoints. */
@Component
@ConditionalOnProperty(name = "senfonline.sessions.enabled", havingValue = "true")
class StaffMfa {
    private static final String STAFF_ROLES = "'ADMIN','TEACHER_REVIEWER','MODERATOR','SUPPORT','AUDITOR'";
    private final JdbcTemplate jdbc;
    private final boolean enabled;
    private final SecretKeySpec encryptionKey;

    StaffMfa(JdbcTemplate jdbc, @Value("${senfonline.staff-mfa.enabled:false}") boolean enabled,
             @Value("${senfonline.staff-mfa.encryption-key:}") String encodedKey) {
        this.jdbc = jdbc;
        this.enabled = enabled;
        if (!enabled) {
            encryptionKey = null;
        } else {
            byte[] key;
            try { key = Base64.getDecoder().decode(encodedKey); }
            catch (IllegalArgumentException ex) { throw new IllegalStateException("Invalid staff MFA encryption key"); }
            if (key.length != 32) throw new IllegalStateException("Staff MFA requires a separate 32-byte encryption key");
            encryptionKey = new SecretKeySpec(key, "AES");
            Arrays.fill(key, (byte) 0);
        }
    }

    boolean required(UUID user) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id = ? AND role IN (" + STAFF_ROLES + "))",
                Boolean.class, user));
    }

    boolean permitsSession(UUID user, UUID factor) {
        if (factor == null) return !required(user);
        return enabled && Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS(SELECT 1 FROM staff_mfa_factors WHERE id = ? AND user_id = ?
                    AND revoked_at IS NULL)
                """, Boolean.class, factor, user));
    }

    /** Call only under the user row lock. Returns the factor ID if a fresh code was consumed. */
    UUID consume(UUID user, String code) {
        if (!enabled || code == null || !code.matches("[0-9]{6}")) return null;
        List<Factor> factors = jdbc.query("""
                SELECT id, secret_nonce, secret_ciphertext, last_used_step FROM staff_mfa_factors
                WHERE user_id = ? AND revoked_at IS NULL FOR UPDATE
                """, (rs, row) -> new Factor(rs.getObject(1, UUID.class), rs.getBytes(2),
                        rs.getBytes(3), rs.getLong(4)), user);
        if (factors.size() != 1) return null;
        Factor factor = factors.getFirst();
        byte[] seed;
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, encryptionKey, new GCMParameterSpec(128, factor.nonce()));
            cipher.updateAAD(aad(user, factor.id()));
            seed = cipher.doFinal(factor.ciphertext());
        } catch (GeneralSecurityException ex) {
            return null;
        }
        try {
            long now = Instant.now().getEpochSecond() / 30;
            long matched = -1;
            // Accept one adjacent step for clock drift; never reuse a consumed or older step.
            for (long step = now - 1; step <= now + 1; step++) {
                boolean same = MessageDigest.isEqual(totp(seed, step).getBytes(StandardCharsets.US_ASCII),
                        code.getBytes(StandardCharsets.US_ASCII));
                if (same && step > factor.lastUsedStep()) matched = step;
            }
            if (matched < 0) return null;
            int updated = jdbc.update("""
                    UPDATE staff_mfa_factors SET last_used_step = ? WHERE id = ?
                        AND user_id = ? AND revoked_at IS NULL AND last_used_step < ?
                    """, matched, factor.id(), user, matched);
            return updated == 1 ? factor.id() : null;
        } finally {
            Arrays.fill(seed, (byte) 0);
        }
    }

    static byte[] aad(UUID user, UUID factor) {
        return ("senfonline-totp-v1:" + user + ":" + factor).getBytes(StandardCharsets.US_ASCII);
    }

    // RFC 6238, HMAC-SHA1, six-digit authenticator code and 30-second time step.
    static String totp(byte[] seed, long step) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(seed, "HmacSHA1"));
            byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
            int offset = hash[hash.length - 1] & 0x0f;
            int value = ByteBuffer.wrap(hash, offset, 4).getInt() & 0x7fffffff;
            return String.format(Locale.ROOT, "%06d", value % 1_000_000);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("TOTP unavailable", ex);
        }
    }

    private record Factor(UUID id, byte[] nonce, byte[] ciphertext, long lastUsedStep) {}
}
