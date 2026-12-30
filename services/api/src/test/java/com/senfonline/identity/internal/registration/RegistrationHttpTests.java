package com.senfonline.identity.internal.registration;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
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

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "senfonline.registration.enabled=true")
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class RegistrationHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired RegistrationRateLimiter limiter;
    @MockitoBean SmtpRegistrationMailer mailer;

    private final HttpClient client = HttpClient.newHttpClient();

    private HttpResponse<String> post(String path, String body) throws Exception {
        return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/auth/" + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void registrationVerificationAndDuplicateAreSafe() throws Exception {
        String email = UUID.randomUUID() + "@example.invalid";
        String password = "synthetic-long-password";
        String registration = """
                {"email":"%s","password":"%s","displayName":"Synthetic learner","locale":"fa-AF","timeZone":"Asia/Kabul"}
                """.formatted(email, password);
        HttpResponse<String> accepted = post("register", registration);
        assertThat(accepted.statusCode()).isEqualTo(202);
        assertThat(accepted.body()).doesNotContain(email, password);
        ArgumentCaptor<String> tokenCaptor = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(10000)).sendVerification(eq(email), tokenCaptor.capture());
        String token = tokenCaptor.getValue();
        UUID id = jdbc.queryForObject("SELECT id FROM users WHERE email_normalized = ?", UUID.class, email);
        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class, id);
        assertThat(hash).startsWith("$argon2id$").doesNotContain(password);
        assertThat(new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2).matches(password, hash)).isTrue();
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ?", String.class, id))
                .containsExactly("STUDENT");
        assertThat(jdbc.queryForObject("SELECT token_hash FROM verification_tokens WHERE user_id = ?", String.class, id))
                .isEqualTo(VerificationTokens.digest(token)).isNotEqualTo(token);

        HttpResponse<String> duplicate = post("register", registration);
        assertThat(duplicate.statusCode()).isEqualTo(202);
        assertThat(duplicate.body()).isEqualTo(accepted.body());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE email_normalized = ?", Long.class, email))
                .isEqualTo(1L);

        assertThat(post("verify-email", "{\"token\":\"" + token + "\"}").statusCode()).isEqualTo(200);
        assertThat(post("verify-email", "{\"token\":\"" + token + "\"}").statusCode()).isEqualTo(400);
        assertThat(jdbc.queryForMap("SELECT status, eligibility_state FROM users WHERE id = ?", id))
                .containsEntry("status", "ACTIVE").containsEntry("eligibility_state", "PENDING");
    }

    @Test
    void resentTokenSupersedesOriginalAndUnknownAddressIsGeneric() throws Exception {
        String email = UUID.randomUUID() + "@example.invalid";
        String registration = """
                {"email":"%s","password":"synthetic-long-password","displayName":"Synthetic learner"}
                """.formatted(email);
        assertThat(post("register", registration).statusCode()).isEqualTo(202);
        ArgumentCaptor<String> first = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(10000)).sendVerification(eq(email), first.capture());
        HttpResponse<String> resend = post("resend-verification", "{\"email\":\"" + email + "\"}");
        assertThat(resend.statusCode()).isEqualTo(202);
        ArgumentCaptor<String> both = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(10000).times(2)).sendVerification(eq(email), both.capture());
        assertThat(post("verify-email", "{\"token\":\"" + first.getValue() + "\"}").statusCode()).isEqualTo(400);
        assertThat(post("verify-email", "{\"token\":\"" + both.getValue() + "\"}").statusCode()).isEqualTo(200);
        assertThat(post("resend-verification", "{\"email\":\"absent@example.invalid\"}").body())
                .isEqualTo(resend.body());
    }

    @Test
    void expiredTokenCannotActivateAccount() throws Exception {
        String email = UUID.randomUUID() + "@example.invalid";
        String registration = """
                {"email":"%s","password":"synthetic-long-password","displayName":"Synthetic learner"}
                """.formatted(email);
        assertThat(post("register", registration).statusCode()).isEqualTo(202);
        ArgumentCaptor<String> captured = ArgumentCaptor.forClass(String.class);
        verify(mailer, timeout(10000)).sendVerification(eq(email), captured.capture());
        jdbc.update("""
                UPDATE verification_tokens SET created_at = CURRENT_TIMESTAMP - INTERVAL '2 hours',
                expires_at = CURRENT_TIMESTAMP - INTERVAL '1 hour' WHERE token_hash = ?
                """, VerificationTokens.digest(captured.getValue()));
        assertThat(post("verify-email", "{\"token\":\"" + captured.getValue() + "\"}").statusCode()).isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT status FROM users WHERE email_normalized = ?", String.class, email))
                .isEqualTo("PENDING_VERIFICATION");
    }

    @Test
    void persistentLimiterStopsAtConfiguredCount() {
        String subject = UUID.randomUUID().toString();
        assertThat(limiter.allow("test", subject, 2, 600)).isTrue();
        assertThat(limiter.allow("test", subject, 2, 600)).isTrue();
        assertThat(limiter.allow("test", subject, 2, 600)).isFalse();
    }

    @Test
    void invalidRequestAndUnavailableLoginDoNotExposeSecrets() throws Exception {
        HttpResponse<String> invalid = post("register", """
                {"email":"wrong","password":"tiny","displayName":"Synthetic"}
                """);
        assertThat(invalid.statusCode()).isEqualTo(400);
        assertThat(invalid.body()).doesNotContain("tiny");
        assertThat(post("login", "{}").statusCode()).isEqualTo(403);
    }
}
