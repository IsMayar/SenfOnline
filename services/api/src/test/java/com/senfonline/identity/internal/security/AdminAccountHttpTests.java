package com.senfonline.identity.internal.security;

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
        "senfonline.staff-mfa.enabled=true",
        "senfonline.staff-mfa.encryption-key=AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=",
        "senfonline.admin-accounts.enabled=true",
        "senfonline.guardian-safety.enabled=true",
        "senfonline.guardian-review.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class AdminAccountHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String ORIGIN = "https://staging.example.invalid";
    private static final String PASSWORD = "synthetic-admin-password";
    private static final String ROOT = "auth/web/admin/accounts/";
    // Test-only synthetic key.
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");

    @BeforeEach
    void clearSyntheticSourceBucket() {
        // The CI database is synthetic and reused across HTTP test classes.
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope = 'login-source'");
    }

    private UUID user(String role) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO users (id,email_normalized,password_hash,display_name,status,email_verified_at)
                VALUES (?,?,?,'Synthetic account','ACTIVE',CURRENT_TIMESTAMP)
                """, id, id + "@example.invalid",
                new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2).encode(PASSWORD));
        jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?,?)", id, role);
        return id;
    }

    private byte[] confirmFixture(UUID user) throws Exception {
        UUID factor = UUID.randomUUID();
        byte[] seed = new byte[20], nonce = new byte[12];
        SecureRandom random = new SecureRandom();
        random.nextBytes(seed);
        random.nextBytes(nonce);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(TEST_KEY, "AES"), new GCMParameterSpec(128, nonce));
        cipher.updateAAD(StaffMfa.aad(user, factor));
        jdbc.update("INSERT INTO staff_mfa_factors (id,user_id,secret_nonce,secret_ciphertext) VALUES (?,?,?,?)",
                factor, user, nonce, cipher.doFinal(seed));
        return seed;
    }

    private Web loginWeb(UUID user, byte[] seed) throws Exception {
        var csrf = request("GET", "auth/web/csrf", "");
        String csrfCookie = cookie(csrf, "__Host-senf-csrf");
        String token = field(csrf.body(), "token"), header = field(csrf.body(), "headerName");
        // Use the preceding TOTP step for sign-in, reserving the current step for mutation.
        String loginCode = seed == null ? null : StaffMfa.totp(seed, Instant.now().getEpochSecond() / 30 - 1);
        var login = request("POST", "auth/web/login", credentials(user, loginCode), "Origin", ORIGIN,
                "Cookie", csrfCookie, header, token);
        assertThat(login.statusCode()).isEqualTo(200);
        return new Web(user, seed, loginCode, csrfCookie + "; " + cookie(login, "__Host-senf-access"),
                header, token);
    }
    private Web admin() throws Exception {
        UUID id = user("ADMIN");
        return loginWeb(id, confirmFixture(id));
    }
    private String[] headers(Web web) {
        return new String[]{"Origin", ORIGIN, "Cookie", web.cookies(), web.csrfHeader(), web.csrf()};
    }
    private static String code(Web web) { return StaffMfa.totp(web.seed(), Instant.now().getEpochSecond() / 30); }
    private static String body(long version, String code, String field, String value) {
        return "{\"version\":" + version + ",\"mfaCode\":\"" + code + "\",\"" + field + "\":\"" + value + "\"}";
    }
    private static String credentials(UUID user, String code) {
        return "{\"email\":\"" + user + "@example.invalid\",\"password\":\"" + PASSWORD + "\""
                + (code == null ? "" : ",\"mfaCode\":\"" + code + "\"") + "}";
    }
    private HttpResponse<String> request(String method, String path, String body, String... headers) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/" + path));
        if ("POST".equals(method)) builder.header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body));
        else if ("PUT".equals(method)) builder.header("Content-Type", "application/json").PUT(HttpRequest.BodyPublishers.ofString(body));
        else if ("DELETE".equals(method)) builder.DELETE();
        else builder.GET();
        for (int i = 0; i < headers.length; i += 2) builder.header(headers[i], headers[i + 1]);
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }
    private static String field(String body, String name) {
        var m = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]+)\"").matcher(body);
        if (!m.find()) throw new AssertionError("Missing field " + name);
        return m.group(1);
    }
    private static String cookie(HttpResponse<?> res, String name) {
        return res.headers().allValues("Set-Cookie").stream().filter(s -> s.startsWith(name + "="))
                .findFirst().orElseThrow().split(";", 2)[0];
    }

    @Test
    void suspendAndReinstateRequireAdminMfaAndNeverRestoreOldSessions() throws Exception {
        UUID learner = user("STUDENT");
        Web regular = loginWeb(learner, null);
        Web admin = admin();
        String path = ROOT + learner;
        assertThat(request("GET", path, "", headers(regular)).statusCode()).isEqualTo(403);
        assertThat(request("GET", ROOT + admin.id(), "", headers(admin)).statusCode()).isEqualTo(403);
        assertThat(request("GET", path, "", headers(admin)).statusCode()).isEqualTo(200);
        String body = body(0, code(admin), "reason", "ACCOUNT_SECURITY");
        assertThat(request("POST", path + "/suspend", body, "Origin", ORIGIN, "Cookie", admin.cookies())
                .statusCode()).isEqualTo(403);
        assertThat(request("POST", path + "/suspend", body, "Origin", "https://evil.invalid",
                "Cookie", admin.cookies(), admin.csrfHeader(), admin.csrf()).statusCode()).isEqualTo(403);
        assertThat(request("POST", path + "/suspend", body(0, admin.loginCode(), "reason", "ACCOUNT_SECURITY"),
                headers(admin)).statusCode()).isEqualTo(403);
        assertThat(request("POST", path + "/suspend", body(0, code(admin), "reason", "ACCOUNT_SECURITY"),
                headers(admin)).statusCode()).isEqualTo(200);
        assertThat(request("GET", "auth/web/me", "", headers(regular)).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/login", credentials(learner, null)).statusCode()).isEqualTo(401);
        Web stale = admin();
        assertThat(request("POST", path + "/reinstate", body(0, code(stale), "reason", "REVIEW_COMPLETED"),
                headers(stale)).statusCode()).isEqualTo(409);
        Web second = admin();
        assertThat(request("POST", path + "/reinstate", body(1, code(second), "reason", "REVIEW_COMPLETED"),
                headers(second)).statusCode()).isEqualTo(200);
        assertThat(request("GET", "auth/web/me", "", headers(regular)).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/login", credentials(learner, null)).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id = ?", String.class, learner)).isEqualTo("PENDING");
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id = ?", String.class, learner))
                .contains("ACCOUNT_SUSPENDED", "ACCOUNT_REINSTATED");
        assertThat(jdbc.queryForObject("SELECT actor_user_id FROM security_audit_events WHERE user_id = ? AND event_type = 'ACCOUNT_SUSPENDED'",
                UUID.class, learner)).isEqualTo(admin.id());
    }

    @Test
    void staffRoleChangesRequirePreEnrolledFactorAndRevokeSessions() throws Exception {
        UUID learner = user("STUDENT");
        Web admin = admin();
        String path = ROOT + learner;
        assertThat(request("POST", path + "/grant-role", body(0, code(admin), "role", "SUPPORT"), headers(admin))
                .statusCode()).isEqualTo(409);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ?", String.class, learner))
                .containsExactly("STUDENT");
        confirmFixture(learner);
        Web regular = loginWeb(learner, null);
        Web grant = admin();
        assertThat(request("POST", path + "/grant-role", body(0, code(grant), "role", "SUPPORT"), headers(grant))
                .statusCode()).isEqualTo(200);
        assertThat(request("GET", "auth/web/me", "", headers(regular)).statusCode()).isEqualTo(401);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ? ORDER BY role", String.class, learner))
                .containsExactly("STUDENT", "SUPPORT");
        jdbc.update("DELETE FROM user_roles WHERE user_id = ? AND role = 'ADMIN'", grant.id());
        assertThat(request("GET", path, "", headers(grant)).statusCode()).isEqualTo(403);
        Web remove = admin();
        assertThat(request("POST", path + "/remove-role", body(1, code(remove), "role", "SUPPORT"), headers(remove))
                .statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ?", String.class, learner))
                .containsExactly("STUDENT");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM staff_mfa_factors WHERE user_id = ? AND revoked_at IS NULL",
                Long.class, learner)).isZero();
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id = ?", String.class, learner))
                .contains("STAFF_ROLE_GRANTED", "STAFF_ROLE_REMOVED");
        Web forbidden = admin();
        assertThat(request("POST", path + "/grant-role", body(2, code(forbidden), "role", "ADMIN"), headers(forbidden))
                .statusCode()).isEqualTo(400);
    }

    @Test
    void guardianReviewIsVersionedPrivateAndNeverGrantsEligibility() throws Exception {
        UUID studentId = user("STUDENT"), adultId = user("STUDENT"), strangerId = user("STUDENT");
        Web student = loginWeb(studentId, null), adult = loginWeb(adultId, null), stranger = loginWeb(strangerId,null);
        assertThat(request("PUT", "auth/web/me/age-band", "{\"ageBand\":\"AGE_13_17\"}", headers(student)).statusCode()).isEqualTo(200);
        assertThat(request("PUT", "auth/web/me/age-band", "{\"ageBand\":\"AGE_18_PLUS\"}", headers(adult)).statusCode()).isEqualTo(200);
        var paired = request("POST", "auth/web/me/guardian-pairing", "{}", headers(student));
        assertThat(paired.statusCode()).isEqualTo(201);
        String token = field(paired.body(), "token");
        var claim = request("POST", "auth/web/me/guardian-claims", "{\"token\":\"" + token + "\"}", headers(adult));
        assertThat(claim.statusCode()).isEqualTo(201);
        String link = field(claim.body(), "id");
        String reviewPath = "auth/web/me/guardian-links/" + link + "/review";
        String acknowledgment = "{\"policyVersion\":\"SENF-GUARDIAN-REQUEST-STAGING-V1\",\"acknowledged\":true}";
        assertThat(request("POST", reviewPath, acknowledgment, headers(student)).statusCode()).isEqualTo(403);
        assertThat(request("POST", reviewPath, acknowledgment.replace("true","false"), headers(adult)).statusCode()).isEqualTo(400);
        var requested = request("POST", reviewPath, acknowledgment, headers(adult));
        assertThat(requested.statusCode()).isEqualTo(201);
        String review = field(requested.body(),"id");
        assertThat(requested.body()).contains("PENDING_REVIEW","stagingOnly").doesNotContain(studentId.toString(),adultId.toString(),token);
        assertThat(request("POST", reviewPath, acknowledgment, headers(adult)).statusCode()).isEqualTo(409);
        assertThat(request("GET", reviewPath, "", headers(stranger)).statusCode()).isEqualTo(404);
        assertThat(request("GET", reviewPath, "", headers(student)).statusCode()).isEqualTo(200);
        String adminPath = "auth/web/admin/guardian-reviews/" + review;
        assertThat(request("GET",adminPath,"",headers(adult)).statusCode()).isEqualTo(403);
        Web reviewer=admin();
        assertThat(request("GET",adminPath,"",headers(reviewer)).statusCode()).isEqualTo(200);
        String decision = """
                {"version":0,"mfaCode":"%s","decision":"REVIEWED_STAGING","reason":"STAGING_REVIEW_COMPLETE"}
                """.formatted(code(reviewer));
        assertThat(request("POST",adminPath+"/decision",decision,"Origin",ORIGIN,"Cookie",reviewer.cookies()).statusCode()).isEqualTo(403);
        decision = """
                {"version":0,"mfaCode":"%s","decision":"REVIEWED_STAGING","reason":"STAGING_REVIEW_COMPLETE"}
                """.formatted(reviewer.loginCode());
        assertThat(request("POST",adminPath+"/decision",decision,headers(reviewer)).statusCode()).isEqualTo(403);
        decision = """
                {"version":0,"mfaCode":"%s","decision":"REVIEWED_STAGING","reason":"STAGING_REVIEW_COMPLETE"}
                """.formatted(code(reviewer));
        assertThat(request("POST",adminPath+"/decision",decision,headers(reviewer)).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT status FROM guardian_links WHERE id=?",String.class,UUID.fromString(link))).isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id=?",String.class,studentId)).isEqualTo("GUARDIAN_REQUIRED");
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,adultId)).containsExactly("STUDENT");
        assertThat(request("DELETE","auth/web/me/guardian-links/"+link,"",headers(student)).statusCode()).isEqualTo(204);
        assertThat(request("GET",reviewPath,"",headers(adult)).body()).contains("WITHDRAWN");
        assertThat(jdbc.queryForObject("SELECT withdrawn_by FROM guardian_consent_records WHERE id=?",UUID.class,UUID.fromString(review))).isEqualTo(studentId);
        assertThat(jdbc.queryForObject("SELECT reviewed_by FROM guardian_consent_records WHERE id=?",UUID.class,UUID.fromString(review))).isEqualTo(reviewer.id());
        Web later=admin();
        String withdrawnDecision = """
                {"version":2,"mfaCode":"%s","decision":"REVIEWED_STAGING","reason":"STAGING_REVIEW_COMPLETE"}
                """.formatted(code(later));
        assertThat(request("POST",adminPath+"/decision",withdrawnDecision,headers(later)).statusCode()).isEqualTo(409);
    }

    @Test
    void rejectionAndStaleReviewAreAuditedAndRemainFailClosed() throws Exception {
        UUID student = user("STUDENT"), guardian = user("STUDENT");
        Web s = loginWeb(student,null), g = loginWeb(guardian,null);
        assertThat(request("PUT","auth/web/me/age-band","{\"ageBand\":\"UNDER_13\"}",headers(s)).statusCode()).isEqualTo(200);
        assertThat(request("PUT","auth/web/me/age-band","{\"ageBand\":\"AGE_18_PLUS\"}",headers(g)).statusCode()).isEqualTo(200);
        UUID link = UUID.randomUUID();
        jdbc.update("INSERT INTO guardian_links (id,guardian_user_id,student_user_id) VALUES (?,?,?)",link,guardian,student);
        var requested = request("POST","auth/web/me/guardian-links/"+link+"/review",
                "{\"policyVersion\":\"SENF-GUARDIAN-REQUEST-STAGING-V1\",\"acknowledged\":true}",headers(g));
        assertThat(requested.statusCode()).isEqualTo(201);
        String id=field(requested.body(),"id"), path="auth/web/admin/guardian-reviews/"+id+"/decision";
        Web stale=admin();
        String decision = """
                {"version":1,"mfaCode":"%s","decision":"REJECTED","reason":"RELATIONSHIP_UNCONFIRMED"}
                """.formatted(code(stale));
        assertThat(request("POST",path,decision,headers(stale)).statusCode()).isEqualTo(409);
        Web principal=admin();
        decision = """
                {"version":0,"mfaCode":"%s","decision":"REJECTED","reason":"RELATIONSHIP_UNCONFIRMED"}
                """.formatted(code(principal));
        assertThat(request("POST",path,decision,headers(principal)).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForObject("SELECT status FROM guardian_links WHERE id=?",String.class,link)).isEqualTo("REJECTED");
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id=?",String.class,student)).isEqualTo("GUARDIAN_REQUIRED");
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id=?",String.class,principal.id()))
                .contains("GUARDIAN_REVIEW_REJECTED");
    }

    private record Web(UUID id, byte[] seed, String loginCode, String cookies, String csrfHeader, String csrf) {}
}
