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
        "senfonline.teacher-applications.enabled=true",
        "senfonline.teacher-review.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class TeacherReviewHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String ORIGIN = "https://staging.example.invalid";
    private static final String PASSWORD = "synthetic-admin-password";
    private static final String ROOT = "auth/web/admin/teacher-applications";
    // Test-only synthetic key.
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");

    @BeforeEach
    void clearSyntheticSourceBucket() {
        // The CI database is synthetic and reused across HTTP test classes.
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope IN ('login-source','teacher-review-source')");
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


    private UUID application(UUID owner, boolean submitted) {
        jdbc.update("UPDATE users SET age_band='AGE_18_PLUS', age_declared_at=CURRENT_TIMESTAMP, eligibility_state='ELIGIBLE' WHERE id=?",owner);
        UUID id=UUID.randomUUID();
        jdbc.update("INSERT INTO teacher_applications (id,applicant_user_id) VALUES (?,?)",id,owner);
        if (submitted) {
            jdbc.update("""
                    UPDATE teacher_applications SET headline='Synthetic mathematics teacher', biography='Synthetic biography',
                    qualifications_summary='Synthetic qualifications',years_experience=2,status='SUBMITTED',
                    submitted_at=CURRENT_TIMESTAMP,version=1 WHERE id=?
                    """,id);
            jdbc.update("INSERT INTO teacher_application_subjects VALUES (?, 'Mathematics')",id);
            jdbc.update("INSERT INTO teacher_application_languages VALUES (?, 'Japanese')",id);
        }
        return id;
    }
    private static String decision(long version,String code,String decision,String reason) {
        return """
                {"version":%d,"mfaCode":"%s","decision":"%s","reason":"%s"}
                """.formatted(version,code,decision,reason);
    }

    @Test
    void queueAndApprovalRequireIndependentAdminAndFreshMfa() throws Exception {
        UUID applicant=user("STUDENT"), id=application(applicant,true);
        UUID draft=application(user("STUDENT"),false);
        Web regular=loginWeb(applicant,null), admin=admin();
        UUID own=application(admin.id(),true);
        UUID nonSynthetic=user("STUDENT"), other=application(nonSynthetic,true);
        jdbc.update("UPDATE users SET email_normalized=? WHERE id=?",nonSynthetic+"@example.com",nonSynthetic);
        UUID reviewerId=user("TEACHER_REVIEWER");
        Web reviewer=loginWeb(reviewerId,confirmFixture(reviewerId));
        assertThat(request("GET",ROOT,"").statusCode()).isEqualTo(401);
        assertThat(request("GET",ROOT,"",headers(regular)).statusCode()).isEqualTo(403);
        assertThat(request("GET",ROOT,"",headers(reviewer)).statusCode()).isEqualTo(403);
        var queue=request("GET",ROOT+"?limit=100","",headers(admin));
        assertThat(queue.statusCode()).isEqualTo(200);
        assertThat(queue.body()).contains(id.toString()).doesNotContain(draft.toString(),own.toString(),other.toString(),applicant.toString());
        assertThat(request("GET",ROOT+"/"+draft,"",headers(admin)).statusCode()).isEqualTo(404);
        assertThat(request("GET",ROOT+"/"+own,"",headers(admin)).statusCode()).isEqualTo(403);
        assertThat(request("GET",ROOT+"/"+other,"",headers(admin)).statusCode()).isEqualTo(404);
        var detail=request("GET",ROOT+"/"+id,"",headers(admin));
        assertThat(detail.statusCode()).isEqualTo(200);
        assertThat(detail.body()).contains("Japanese","SUBMITTED","stagingOnly").doesNotContain(applicant.toString());
        String path=ROOT+"/"+id+"/decision";
        String valid=decision(1,code(admin),"APPROVED","QUALIFICATIONS_ACCEPTED");
        assertThat(request("POST",path,valid,"Origin",ORIGIN,"Cookie",admin.cookies()).statusCode()).isEqualTo(403);
        assertThat(request("POST",path,valid,"Origin","https://evil.invalid","Cookie",admin.cookies(),admin.csrfHeader(),admin.csrf()).statusCode()).isEqualTo(403);
        assertThat(request("POST",path,decision(1,admin.loginCode(),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(403);
        assertThat(request("POST",path,decision(0,code(admin),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(409);
        String fresh=code(admin);
        var approved=request("POST",path,decision(1,fresh,"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin));
        assertThat(approved.statusCode()).isEqualTo(200);
        assertThat(approved.body()).contains("APPROVED","QUALIFICATIONS_ACCEPTED");
        var approvedQueue=request("GET",ROOT+"?status=APPROVED","",headers(admin));
        assertThat(approvedQueue.statusCode()).isEqualTo(200);
        assertThat(approvedQueue.body()).contains(id.toString(),"APPROVED");
        assertThat(request("GET",ROOT+"?status=SUBMITTED","",headers(admin)).body()).doesNotContain(id.toString());
        assertThat(request("GET",ROOT+"?status=DRAFT","",headers(admin)).statusCode()).isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT reviewer_user_id FROM teacher_application_reviews WHERE application_id=?",UUID.class,id)).isEqualTo(admin.id());
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,applicant)).containsExactly("STUDENT");
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id=?",String.class,admin.id()))
                .contains("TEACHER_APPLICATION_APPROVED");
        var ownerView=request("GET","auth/web/me/teacher-application","",headers(regular));
        assertThat(ownerView.body()).contains("APPROVED","QUALIFICATIONS_ACCEPTED");
        UUID remaining=application(user("STUDENT"),true);
        assertThat(request("POST",ROOT+"/"+remaining+"/decision",
                decision(1,fresh,"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(403);
        assertThat(request("POST",path,decision(2,code(admin),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(409);
    }

    @Test
    void eligibilityLossPreventsApprovalButAllowsRejection() throws Exception {
        UUID applicant=user("STUDENT"), id=application(applicant,true);
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        Web admin=admin();
        String path=ROOT+"/"+id+"/decision";
        assertThat(request("POST",path,decision(1,code(admin),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(409);
        assertThat(request("POST",path,decision(1,code(admin),"REJECTED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(400);
        var rejected=request("POST",path,decision(1,code(admin),"REJECTED","INELIGIBLE"),headers(admin));
        assertThat(rejected.statusCode()).isEqualTo(200);
        assertThat(rejected.body()).contains("REJECTED","INELIGIBLE");
        var rejectedQueue=request("GET",ROOT+"?status=REJECTED","",headers(admin));
        assertThat(rejectedQueue.statusCode()).isEqualTo(200);
        assertThat(rejectedQueue.body()).contains(id.toString(),"REJECTED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM teacher_application_reviews WHERE application_id=?",Long.class,id)).isEqualTo(1L);
    }
    private record Web(UUID id, byte[] seed, String loginCode, String cookies, String csrfHeader, String csrf) {}
}
