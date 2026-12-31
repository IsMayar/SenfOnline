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
        "senfonline.teacher-review.enabled=true",
        "senfonline.teacher-activation.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class TeacherActivationHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String ORIGIN = "https://staging.example.invalid";
    private static final String PASSWORD = "synthetic-admin-password";
    private static final String ROOT = "auth/web/admin/teacher-activations/";
    // Test-only synthetic key.
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");

    @BeforeEach
    void clearSyntheticSourceBucket() {
        // The CI database is synthetic and reused across HTTP test classes.
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope IN ('login-source','teacher-review-source','teacher-activation-source')");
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


    private static String activation(long version,String mfa) {
        return """
                {"version":%d,"mfaCode":"%s"}
                """.formatted(version,mfa);
    }
    private static String revoke(long version,String mfa) {
        return """
                {"version":%d,"mfaCode":"%s","reason":"USER_REQUEST"}
                """.formatted(version,mfa);
    }
    private void approve(UUID application,Web admin) throws Exception {
        String path="auth/web/admin/teacher-applications/"+application+"/decision";
        assertThat(request("POST",path,decision(1,code(admin),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(admin)).statusCode()).isEqualTo(200);
    }

    @Test
    void onlyReviewedSyntheticTeacherCanActivateAndRevocationRemovesAccess() throws Exception {
        UUID applicant=user("STUDENT"), id=application(applicant,true);
        Web owner=loginWeb(applicant,null), admin=admin();
        String path=ROOT+id;
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(owner)).statusCode()).isEqualTo(403);
        assertThat(request("GET",path,"",headers(owner)).statusCode()).isEqualTo(403);
        assertThat(request("POST",path+"/activate",activation(1,code(admin)),headers(admin)).statusCode()).isEqualTo(409);
        approve(id,admin);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,applicant)).containsExactly("STUDENT");
        Web activator=admin();
        var pending=request("GET",path,"",headers(activator));
        assertThat(pending.statusCode()).isEqualTo(200);
        String act=activation(2,code(activator));
        assertThat(request("POST",path+"/activate",act,"Origin",ORIGIN,"Cookie",activator.cookies()).statusCode()).isEqualTo(403);
        assertThat(request("POST",path+"/activate",activation(2,activator.loginCode()),headers(activator)).statusCode()).isEqualTo(403);
        assertThat(request("POST",path+"/activate",activation(1,code(activator)),headers(activator)).statusCode()).isEqualTo(409);
        var active=request("POST",path+"/activate",activation(2,code(activator)),headers(activator));
        assertThat(active.statusCode()).isEqualTo(200);
        assertThat(active.body()).contains("ACTIVE","Japanese","Synthetic mathematics teacher","publicVisible").doesNotContain(applicant.toString());
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=? ORDER BY role",String.class,applicant)).containsExactly("STUDENT","TEACHER");
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(owner)).statusCode()).isEqualTo(401);
        Web teacher=loginWeb(applicant,null);
        var profile=request("GET","auth/web/me/teacher-profile","",headers(teacher));
        assertThat(profile.statusCode()).isEqualTo(200);
        assertThat(profile.body()).contains("Synthetic mathematics teacher","Japanese","stagingOnly","publicVisible");
        assertThat(profile.body().replaceAll("\\s+","")).contains("\"publicVisible\":false");
        UUID stranger=user("STUDENT");
        jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?,'TEACHER')",stranger);
        jdbc.update("UPDATE users SET age_band='AGE_18_PLUS',age_declared_at=CURRENT_TIMESTAMP,eligibility_state='ELIGIBLE' WHERE id=?",stranger);
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(loginWeb(stranger,null))).statusCode()).isEqualTo(403);
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(teacher)).statusCode()).isEqualTo(403);
        Web revoker=admin();
        assertThat(request("POST",path+"/revoke",revoke(1,code(revoker)),headers(revoker)).statusCode()).isEqualTo(409);
        var revoked=request("POST",path+"/revoke",revoke(0,code(revoker)),headers(revoker));
        assertThat(revoked.statusCode()).isEqualTo(200);
        assertThat(revoked.body()).contains("REVOKED","USER_REQUEST");
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,applicant)).containsExactly("STUDENT");
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(teacher)).statusCode()).isEqualTo(401);
        assertThat(request("GET","auth/web/me/teacher-profile","",headers(loginWeb(applicant,null))).statusCode()).isEqualTo(403);
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id=?",String.class,activator.id())).contains("TEACHER_ACTIVATED");
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id=?",String.class,revoker.id())).contains("TEACHER_ACTIVATION_REVOKED");
    }

    @Test
    void approvedApplicantWithLostEligibilityOrRealEmailCannotActivate() throws Exception {
        UUID applicant=user("STUDENT"), id=application(applicant,true);
        approve(id,admin());
        Web staff=admin();
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        assertThat(request("POST",ROOT+id+"/activate",activation(2,code(staff)),headers(staff)).statusCode()).isEqualTo(409);
        jdbc.update("UPDATE users SET email_normalized=?,eligibility_state='ELIGIBLE' WHERE id=?",applicant+"@example.com",applicant);
        assertThat(request("POST",ROOT+id+"/activate",activation(2,code(staff)),headers(staff)).statusCode()).isEqualTo(404);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM teacher_profiles WHERE application_id=?",Long.class,id)).isZero();
    }
    private record Web(UUID id, byte[] seed, String loginCode, String cookies, String csrfHeader, String csrf) {}
}
