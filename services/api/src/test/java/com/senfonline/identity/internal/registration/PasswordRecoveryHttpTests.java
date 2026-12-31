package com.senfonline.identity.internal.registration;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "senfonline.registration.enabled=true",
        "senfonline.sessions.enabled=true",
        "senfonline.recovery.enabled=true",
        "senfonline.sessions.signing-key=Y2ktdGVzdC1vbmx5LXN5bnRoZXRpYy1rZXktbm90LXJlYWw=",
        "senfonline.sessions.web-origin=https://staging.example.invalid"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class PasswordRecoveryHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean SmtpRegistrationMailer mailer;
    private final HttpClient client = HttpClient.newHttpClient();
    private static final String OLD = "synthetic-old-password";
    private static final String NEW = "synthetic-new-password";

    private HttpResponse<String> post(String path, String json) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/" + path))
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(json)).build(),
                HttpResponse.BodyHandlers.ofString());
    }
    private static String field(String json, String name) {
        var matcher = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]+)\"").matcher(json);
        if (!matcher.find()) throw new AssertionError("Expected field " + name);
        return matcher.group(1);
    }
    private static String emailBody(String email) { return "{\"email\":\"" + email + "\"}"; }
    private static String loginBody(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }
    private static String tokenBody(String token) { return "{\"token\":\"" + token + "\"}"; }
    private static String resetBody(String token) {
        return "{\"token\":\"" + token + "\",\"newPassword\":\"" + NEW + "\"}";
    }
    private int me(String access) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/me"))
                .header("Authorization", "Bearer " + access).GET().build(),
                HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    @Test
    void recoveryIsGenericSingleUseAndRevokesExistingSessions() throws Exception {
        UUID id = UUID.randomUUID();
        String email = id + "@example.invalid";
        jdbc.update("""
                INSERT INTO users (id, email_normalized, password_hash, display_name, status, email_verified_at)
                VALUES (?, ?, ?, 'Synthetic learner', 'ACTIVE', CURRENT_TIMESTAMP)
                """, id, email, new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2).encode(OLD));
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'STUDENT')", id);
        HttpResponse<String> login = post("login", loginBody(email, OLD));
        assertThat(login.statusCode()).isEqualTo(200);
        String access = field(login.body(), "accessToken");
        String refresh = field(login.body(), "refreshToken");
        HttpResponse<String> forgot = post("password/forgot", emailBody(email));
        assertThat(forgot.statusCode()).isEqualTo(202);
        var unknown = post("password/forgot", emailBody(UUID.randomUUID() + "@example.invalid"));
        assertThat(unknown.statusCode()).isEqualTo(202);
        assertThat(unknown.body()).isEqualTo(forgot.body());
        ArgumentCaptor<String> captor = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(10000)).sendPasswordReset(eq(email), captor.capture());
        String token = captor.getValue();
        assertThat(jdbc.queryForObject("""
                SELECT token_hash FROM verification_tokens WHERE user_id = ? AND purpose = 'RESET_PASSWORD'
                """, String.class, id)).isEqualTo(VerificationTokens.digest(token)).isNotEqualTo(token);

        String verification = VerificationTokens.generate();
        jdbc.update("""
                INSERT INTO verification_tokens (id,user_id,purpose,token_hash,expires_at)
                VALUES (?,?,'VERIFY_EMAIL',?,CURRENT_TIMESTAMP + INTERVAL '15 minutes')
                """, UUID.randomUUID(), id, VerificationTokens.digest(verification));
        var checked = post("password/verify-reset-token", tokenBody(token));
        assertThat(checked.statusCode()).isEqualTo(204);
        assertThat(checked.headers().firstValue("Cache-Control")).hasValue("no-store");
        assertThat(post("password/verify-reset-token", tokenBody(token)).statusCode()).isEqualTo(204);
        assertThat(post("password/verify-reset-token", tokenBody(verification)).statusCode()).isEqualTo(400);
        assertThat(post("password/verify-reset-token", tokenBody(VerificationTokens.generate())).statusCode()).isEqualTo(400);
        assertThat(post("password/verify-reset-token", tokenBody("invalid")).statusCode()).isEqualTo(400);
        String expired = VerificationTokens.generate();
        jdbc.update("""
                INSERT INTO verification_tokens (id,user_id,purpose,token_hash,created_at,expires_at)
                VALUES (?,?,'RESET_PASSWORD',?,CURRENT_TIMESTAMP - INTERVAL '16 minutes',CURRENT_TIMESTAMP - INTERVAL '1 minute')
                """, UUID.randomUUID(), id, VerificationTokens.digest(expired));
        assertThat(post("password/verify-reset-token", tokenBody(expired)).statusCode()).isEqualTo(400);
        assertThat(me(access)).isEqualTo(200);
        assertThat(post("password/reset", resetBody(verification)).statusCode()).isEqualTo(400);
        assertThat(post("password/reset", resetBody(token)).statusCode()).isEqualTo(204);
        assertThat(post("password/reset", resetBody(token)).statusCode()).isEqualTo(400);
        assertThat(post("password/verify-reset-token", tokenBody(token)).statusCode()).isEqualTo(400);
        verify(mailer, timeout(10000)).sendPasswordChanged(eq(email));
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id = ?", String.class, id))
                .containsExactly("PASSWORD_RESET");
        assertThat(me(access)).isEqualTo(401);
        assertThat(post("refresh", "{\"refreshToken\":\"" + refresh + "\"}").statusCode()).isEqualTo(401);
        assertThat(post("login", loginBody(email, OLD)).statusCode()).isEqualTo(401);
        assertThat(post("login", loginBody(email, NEW)).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM verification_tokens WHERE user_id = ?
                AND used_at IS NULL AND invalidated_at IS NULL
                """, Long.class, id)).isZero();
    }
}
