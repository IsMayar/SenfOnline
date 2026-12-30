package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.registration.VerificationTokens;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "senfonline.sessions.enabled=true",
        "senfonline.sessions.signing-key=Y2ktdGVzdC1vbmx5LXN5bnRoZXRpYy1rZXktbm90LXJlYWw=",
        "senfonline.sessions.web-origin=https://staging.example.invalid",
        "senfonline.staff-mfa.enabled=true",
        "senfonline.staff-mfa.encryption-key=AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8="
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class StaffMfaHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient client = HttpClient.newHttpClient();
    // Synthetic fixed test key only. This is not a deployable credential.
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");
    private static final String PASSWORD = "synthetic-staff-password";

    @Test
    void staffRequiresFreshFactorAndCannotReuseOldLearnerSession() throws Exception {
        UUID user = UUID.randomUUID();
        String email = user + "@example.invalid";
        jdbc.update("""
                INSERT INTO users (id,email_normalized,password_hash,display_name,status,email_verified_at)
                VALUES (?,?,?,'Synthetic staff','ACTIVE',CURRENT_TIMESTAMP)
                """, user, email, new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2).encode(PASSWORD));
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'STUDENT')", user);
        HttpResponse<String> learner = post("login", login(email, null));
        assertThat(learner.statusCode()).isEqualTo(200);
        // Model a trusted operator's role assignment. No self-service role API exists.
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'ADMIN')", user);
        assertThat(me(field(learner.body(), "accessToken"))).isEqualTo(401);
        assertThat(post("refresh", refresh(field(learner.body(), "refreshToken"))).statusCode()).isEqualTo(401);
        assertThat(post("login", login(email, "123456")).statusCode()).isEqualTo(401);

        UUID factor = UUID.randomUUID();
        byte[] seed = new byte[20];
        byte[] nonce = new byte[12];
        new SecureRandom().nextBytes(seed);
        new SecureRandom().nextBytes(nonce);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(TEST_KEY, "AES"), new GCMParameterSpec(128, nonce));
        cipher.updateAAD(StaffMfa.aad(user, factor));
        jdbc.update("""
                INSERT INTO staff_mfa_factors (id,user_id,secret_nonce,secret_ciphertext) VALUES (?,?,?,?)
                """, factor, user, nonce, cipher.doFinal(seed));
        assertThat(post("login", login(email, null)).statusCode()).isEqualTo(401);
        assertThat(post("login", login(email, "abcdef")).statusCode()).isEqualTo(401);
        String code = StaffMfa.totp(seed, Instant.now().getEpochSecond() / 30);
        HttpResponse<String> staff = post("login", login(email, code));
        assertThat(staff.statusCode()).isEqualTo(200);
        String access = field(staff.body(), "accessToken");
        String refresh = field(staff.body(), "refreshToken");
        assertThat(me(access)).isEqualTo(200);
        assertThat(post("login", login(email, code)).statusCode()).isEqualTo(401);
        assertThat(jdbc.queryForObject("""
                SELECT mfa_factor_id FROM auth_sessions WHERE refresh_token_hash = ?
                """, UUID.class, VerificationTokens.digest(refresh))).isEqualTo(factor);
        HttpResponse<String> rotated = post("refresh", refresh(refresh));
        assertThat(rotated.statusCode()).isEqualTo(200);
        assertThat(me(field(rotated.body(), "accessToken"))).isEqualTo(200);
        jdbc.update("UPDATE staff_mfa_factors SET revoked_at = CURRENT_TIMESTAMP WHERE id = ?", factor);
        assertThat(me(field(rotated.body(), "accessToken"))).isEqualTo(401);
        assertThat(post("refresh", refresh(field(rotated.body(), "refreshToken"))).statusCode()).isEqualTo(401);
        assertThat(jdbc.queryForList("""
                SELECT event_type FROM security_audit_events WHERE user_id = ?
                """, String.class, user)).contains("STAFF_LOGIN_SUCCEEDED", "STAFF_LOGIN_DENIED");
    }

    private HttpResponse<String> post(String path, String json) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/" + path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json)).build(),
                HttpResponse.BodyHandlers.ofString());
    }
    private int me(String access) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/me"))
                .header("Authorization", "Bearer " + access).GET().build(),
                HttpResponse.BodyHandlers.discarding()).statusCode();
    }
    private static String field(String json, String name) {
        var matcher = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]+)\"").matcher(json);
        if (!matcher.find()) throw new AssertionError("Expected field " + name);
        return matcher.group(1);
    }
    private static String login(String email, String code) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\""
                + (code == null ? "" : ",\"mfaCode\":\"" + code + "\"") + "}";
    }
    private static String refresh(String token) { return "{\"refreshToken\":\"" + token + "\"}"; }
}
