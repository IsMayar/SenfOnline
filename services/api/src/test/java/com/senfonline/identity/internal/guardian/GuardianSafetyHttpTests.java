package com.senfonline.identity.internal.guardian;

import com.senfonline.identity.internal.registration.VerificationTokens;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Pattern;
import org.junit.jupiter.api.BeforeEach;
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
        "senfonline.guardian-safety.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class GuardianSafetyHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String PASSWORD = "synthetic-guardian-password";
    private static final String ORIGIN = "https://staging.example.invalid";

    @BeforeEach
    void isolateSyntheticSourceLimit() {
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope = 'login-source'");
    }

    private UUID user() {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO users (id,email_normalized,password_hash,display_name,status,email_verified_at)
                VALUES (?,?,?,'Synthetic account','ACTIVE',CURRENT_TIMESTAMP)
                """, id, id + "@example.invalid",
                new Argon2PasswordEncoder(16,32,1,19*1024,2).encode(PASSWORD));
        jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?, 'STUDENT')", id);
        return id;
    }
    private static String credentials(UUID id) {
        return "{\"email\":\"" + id + "@example.invalid\",\"password\":\"" + PASSWORD + "\"}";
    }
    private String access(UUID id) throws Exception {
        var login = request("POST", "auth/login", credentials(id));
        assertThat(login.statusCode()).isEqualTo(200);
        return field(login.body(), "accessToken");
    }
    private static String[] auth(String access) { return new String[]{"Authorization", "Bearer " + access}; }
    private static String age(String age) { return "{\"ageBand\":\"" + age + "\"}"; }
    private static String claim(String token) { return "{\"token\":\"" + token + "\"}"; }
    private HttpResponse<String> request(String method, String path, String body, String... headers) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/" + path));
        switch (method) {
            case "PUT", "POST" -> builder.header("Content-Type","application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(body));
            case "DELETE" -> builder.DELETE();
            default -> builder.GET();
        }
        for (int i=0; i<headers.length; i+=2) builder.header(headers[i], headers[i+1]);
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
    private static String field(String body, String name) {
        var m = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]+)\"").matcher(body);
        if (!m.find()) throw new AssertionError("Missing field " + name);
        return m.group(1);
    }
    private static String cookie(HttpResponse<?> response, String name) {
        return response.headers().allValues("Set-Cookie").stream().filter(s -> s.startsWith(name + "="))
                .findFirst().orElseThrow().split(";",2)[0];
    }

    @Test
    void pairingIsPrivatePendingSingleUseAndRevocable() throws Exception {
        UUID student = user(), adult = user(), stranger = user();
        String[] s = auth(access(student)), a = auth(access(adult)), x = auth(access(stranger));
        assertThat(request("GET", "me/safety", "").statusCode()).isEqualTo(401);
        assertThat(request("GET", "me/safety", "", s).body()).contains("UNKNOWN", "PENDING");
        assertThat(request("POST", "me/guardian-pairing", "{}", s).statusCode()).isEqualTo(403);
        assertThat(request("PUT", "me/age-band", age("AGE_13_17"), s).body()).contains("GUARDIAN_REQUIRED");
        assertThat(request("PUT", "me/age-band", age("AGE_18_PLUS"), s).statusCode()).isEqualTo(409);
        assertThat(request("PUT", "me/age-band", age("AGE_18_PLUS"), a).body()).contains("PENDING", "AGE_18_PLUS");
        var first = request("POST", "me/guardian-pairing", "{}", s);
        assertThat(first.statusCode()).isEqualTo(201);
        String old = field(first.body(), "token");
        var second = request("POST", "me/guardian-pairing", "{}", s);
        assertThat(second.statusCode()).isEqualTo(201);
        String current = field(second.body(), "token");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM guardian_pairing_codes WHERE student_user_id = ? AND token_hash = ?",
                Long.class, student, VerificationTokens.digest(current))).isEqualTo(1L);
        assertThat(request("POST", "me/guardian-claims", claim(old), a).statusCode()).isEqualTo(400);
        assertThat(request("POST", "me/guardian-claims", claim(current), s).statusCode()).isEqualTo(400);
        assertThat(request("POST", "me/guardian-claims", claim(current), x).statusCode()).isEqualTo(400);
        var claimed = request("POST", "me/guardian-claims", claim(current), a);
        assertThat(claimed.statusCode()).isEqualTo(201);
        String link = field(claimed.body(), "id");
        assertThat(claimed.body()).contains("PENDING", "AS_GUARDIAN").doesNotContain(student.toString(), current, "@example.invalid");
        assertThat(request("POST", "me/guardian-claims", claim(current), a).statusCode()).isEqualTo(400);
        assertThat(request("GET", "me/guardian-links", "", s).body()).contains(link, "AS_STUDENT", "PENDING");
        assertThat(request("GET", "me/guardian-links", "", x).body()).doesNotContain(link);
        assertThat(request("DELETE", "me/guardian-links/" + link, "", x).statusCode()).isEqualTo(404);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ?", String.class, adult))
                .containsExactly("STUDENT");
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id = ?", String.class, student))
                .isEqualTo("GUARDIAN_REQUIRED");
        assertThat(request("DELETE", "me/guardian-links/" + link, "", a).statusCode()).isEqualTo(204);
        assertThat(request("GET", "me/guardian-links", "", s).body()).contains("REVOKED");
        // Account create-source limit counts failed attempts too. Test cancellation on a separate student.
        UUID other = user();
        String[] o = auth(access(other));
        assertThat(request("PUT", "me/age-band", age("AGE_13_17"), o).statusCode()).isEqualTo(200);
        var third = request("POST", "me/guardian-pairing", "{}", o);
        assertThat(third.statusCode()).isEqualTo(201);
        assertThat(request("DELETE", "me/guardian-pairing", "", o).statusCode()).isEqualTo(204);
        assertThat(request("POST", "me/guardian-claims", claim(field(third.body(), "token")), a).statusCode()).isEqualTo(400);
        String expired = field(request("POST", "me/guardian-pairing", "{}", o).body(), "token");
        jdbc.update("""
                UPDATE guardian_pairing_codes SET created_at = CURRENT_TIMESTAMP - INTERVAL '20 minutes',
                    expires_at = CURRENT_TIMESTAMP - INTERVAL '5 minutes' WHERE token_hash = ?
                """, VerificationTokens.digest(expired));
        assertThat(request("POST", "me/guardian-claims", claim(expired), a).statusCode()).isEqualTo(400);
        String beforeChange = field(request("POST", "me/guardian-pairing", "{}", o).body(), "token");
        String change = """
                {"currentPassword":"%s","newPassword":"synthetic-new-guardian-password"}
                """.formatted(PASSWORD);
        assertThat(request("POST", "me/password", change, o).statusCode()).isEqualTo(204);
        assertThat(request("POST", "me/guardian-claims", claim(beforeChange), a).statusCode()).isEqualTo(400);
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id = ?", String.class, adult))
                .contains("AGE_BAND_DECLARED", "GUARDIAN_LINK_REQUESTED", "GUARDIAN_LINK_REVOKED");
    }

    @Test
    void withdrawalOfSyntheticReviewedLinkRestoresSafetyRestriction() throws Exception {
        UUID student = user(), guardian = user();
        String[] s = auth(access(student)), g = auth(access(guardian));
        assertThat(request("PUT", "me/age-band", age("UNDER_13"), s).statusCode()).isEqualTo(200);
        assertThat(request("PUT", "me/age-band", age("AGE_18_PLUS"), g).statusCode()).isEqualTo(200);
        UUID link = UUID.randomUUID();
        // Synthetic legacy reviewed link only; no approval API or real consent verification exists.
        jdbc.update("""
                INSERT INTO guardian_links (id,guardian_user_id,student_user_id,status,verified_at,policy_version)
                VALUES (?,?,?,'VERIFIED',CURRENT_TIMESTAMP,'synthetic-only')
                """, link, guardian, student);
        jdbc.update("UPDATE users SET eligibility_state = 'ELIGIBLE' WHERE id = ?", student);
        assertThat(request("DELETE", "me/guardian-links/" + link, "", g).statusCode()).isEqualTo(204);
        assertThat(request("GET", "me/safety", "", s).statusCode()).isEqualTo(401);
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id = ?", String.class, student))
                .isEqualTo("GUARDIAN_REQUIRED");
        assertThat(jdbc.queryForObject("SELECT revoked_by FROM guardian_links WHERE id = ?", UUID.class, link)).isEqualTo(guardian);
    }

    @Test
    void webAgeDeclarationRequiresOriginAndCsrf() throws Exception {
        UUID student = user();
        var csrf = request("GET", "auth/web/csrf", "");
        String csrfCookie = cookie(csrf,"__Host-senf-csrf"), header = field(csrf.body(),"headerName"), token = field(csrf.body(),"token");
        var login = request("POST", "auth/web/login", credentials(student), "Origin", ORIGIN, "Cookie", csrfCookie, header, token);
        assertThat(login.statusCode()).isEqualTo(200);
        String cookies = csrfCookie + "; " + cookie(login,"__Host-senf-access");
        assertThat(request("PUT", "auth/web/me/age-band", age("AGE_13_17"), "Origin", ORIGIN, "Cookie", cookies).statusCode()).isEqualTo(403);
        assertThat(request("PUT", "auth/web/me/age-band", age("AGE_13_17"), "Origin", "https://evil.invalid",
                "Cookie", cookies, header, token).statusCode()).isEqualTo(403);
        assertThat(request("PUT", "auth/web/me/age-band", age("AGE_13_17"), "Origin", ORIGIN,
                "Cookie", cookies, header, token).statusCode()).isEqualTo(200);
        assertThat(request("POST", "auth/web/me/guardian-pairing", "{}", "Origin", ORIGIN, "Cookie", cookies).statusCode()).isEqualTo(403);
        assertThat(request("POST", "auth/web/me/guardian-pairing", "{}", "Origin", ORIGIN,
                "Cookie", cookies, header, token).statusCode()).isEqualTo(201);
    }
}
