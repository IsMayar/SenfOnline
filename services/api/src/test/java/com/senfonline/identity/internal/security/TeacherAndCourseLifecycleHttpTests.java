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
import org.mockito.ArgumentCaptor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "senfonline.registration.enabled=true",
        "senfonline.catalog.enabled=true",
        "senfonline.course-management.enabled=true",
        "senfonline.course-review.enabled=true",
        "senfonline.discovery.enabled=true",
        "senfonline.registration.from-email=sender@example.invalid",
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
class TeacherAndCourseLifecycleHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean JavaMailSender mailSender;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String ORIGIN = "https://staging.example.invalid";
    private static final String PASSWORD = "synthetic-admin-password";
    private static final String ROOT = "auth/web/admin/teacher-activations/";
    // Test-only synthetic key.
    private static final byte[] TEST_KEY = Base64.getDecoder().decode("AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=");

    @BeforeEach
    void clearSyntheticSourceBucket() {
        // The CI database is synthetic and reused across HTTP test classes.
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope IN ('login-source','teacher-review-source','teacher-activation-source','teacher-application-source','course-draft-source','course-submit-source','course-review-source','register-source','verify-source')");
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
        // Reserve the current TOTP step for mutation. Avoid the final seconds of a
        // window so password verification cannot push a previous-step code out of range.
        if (seed != null) {
            long remaining = 30_000 - Math.floorMod(System.currentTimeMillis(), 30_000);
            if (remaining < 3_000) Thread.sleep(remaining + 100);
        }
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
    // Exercise the real HTTP contract across the two client transports without pre-inserting
    // application/review/profile rows. Only eligibility and enrolled staff are test fixtures.
    @Test
    void registeredApplicantCrossesNativeAndWebLifecycleAndBothSessionsAreRevoked() throws Exception {
        String email=UUID.randomUUID()+"@example.invalid";
        String registration="""
                {"email":"%s","password":"%s","displayName":"Synthetic cross-platform teacher","locale":"fa-AF","timeZone":"Asia/Kabul"}
                """.formatted(email,PASSWORD);
        assertThat(request("POST","auth/register",registration).statusCode()).isEqualTo(202);
        ArgumentCaptor<SimpleMailMessage> message=ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender,timeout(10000)).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(email);
        String token=message.getValue().getText().split("\\R\\s*\\R")[1].strip();
        assertThat(request("POST","auth/verify-email","{\"token\":\""+token+"\"}").statusCode()).isEqualTo(200);
        UUID applicant=jdbc.queryForObject("SELECT id FROM users WHERE email_normalized=?",UUID.class,email);
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id=?",String.class,applicant)).isEqualTo("PENDING");
        var initial=request("POST","auth/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}");
        assertThat(initial.statusCode()).isEqualTo(200);
        String[] nativeBeforeEligibility={"Authorization","Bearer "+field(initial.body(),"accessToken")};
        String nativePath="me/teacher-application", webPath="auth/web/me/teacher-application";
        assertThat(request("POST",nativePath,"{}",nativeBeforeEligibility).statusCode()).isEqualTo(403);

        // No public endpoint can grant eligibility; an explicitly synthetic adult fixture is required.
        jdbc.update("UPDATE users SET age_band='AGE_18_PLUS',age_declared_at=CURRENT_TIMESTAMP,eligibility_state='ELIGIBLE' WHERE id=?",applicant);
        var login=request("POST","auth/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}");
        assertThat(login.statusCode()).isEqualTo(200);
        String[] nativeOwner={"Authorization","Bearer "+field(login.body(),"accessToken")};
        String nativeRefresh=field(login.body(),"refreshToken");
        var csrf=request("GET","auth/web/csrf","");
        String csrfCookie=cookie(csrf,"__Host-senf-csrf"), csrfHeader=field(csrf.body(),"headerName"), csrfToken=field(csrf.body(),"token");
        var webLogin=request("POST","auth/web/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}",
                "Origin",ORIGIN,"Cookie",csrfCookie,csrfHeader,csrfToken);
        assertThat(webLogin.statusCode()).isEqualTo(200);
        String[] webOwner={"Origin",ORIGIN,"Cookie",csrfCookie+"; "+cookie(webLogin,"__Host-senf-access"),csrfHeader,csrfToken};
        var created=request("POST",nativePath,"{}",nativeOwner);
        assertThat(created.statusCode()).isEqualTo(201);
        String id=field(created.body(),"id");
        assertThat(request("GET",webPath,"",webOwner).body()).contains(id,"DRAFT");
        String draft="""
                {"version":0,"headline":"Synthetic cross-platform teacher","biography":"Synthetic biography",
                "qualificationsSummary":"Synthetic qualifications","yearsExperience":2,
                "subjects":["Mathematics","ریاضی"],"languages":["دری","پښتو","日本語"]}
                """;
        assertThat(request("PUT",webPath,draft,webOwner).statusCode()).isEqualTo(200);
        assertThat(request("GET",nativePath,"",nativeOwner).body()).contains(id,"日本語","پښتو");
        assertThat(request("POST",nativePath+"/submit","{\"version\":0}",nativeOwner).statusCode()).isEqualTo(409);
        var submission=request("POST",nativePath+"/submit","{\"version\":1}",nativeOwner);
        assertThat(submission.statusCode()).isEqualTo(200);
        assertThat(submission.body()).contains("SUBMITTED");

        Web reviewer=admin();
        String review="auth/web/admin/teacher-applications";
        assertThat(request("GET",review+"?status=SUBMITTED","",headers(reviewer)).body()).contains(id);
        assertThat(request("GET",review+"/"+id,"",headers(reviewer)).body()).contains("日本語","ریاضی");
        assertThat(request("GET",review+"/"+id,"",nativeOwner).statusCode()).isIn(401,403);
        var approved=request("POST",review+"/"+id+"/decision",decision(2,code(reviewer),"APPROVED","QUALIFICATIONS_ACCEPTED"),headers(reviewer));
        assertThat(approved.statusCode()).isEqualTo(200);
        assertThat(request("GET",nativePath,"",nativeOwner).body()).contains("APPROVED","QUALIFICATIONS_ACCEPTED");
        assertThat(request("GET",webPath,"",webOwner).body()).contains("APPROVED");
        assertThat(request("GET","me/teacher-profile","",nativeOwner).statusCode()).isEqualTo(403);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,applicant)).containsExactly("STUDENT");
        Web activator=admin();
        assertThat(request("POST",ROOT+id+"/activate",activation(3,code(activator)),headers(activator)).statusCode()).isEqualTo(200);
        assertThat(request("GET",nativePath,"",nativeOwner).statusCode()).isEqualTo(401);
        assertThat(request("GET",webPath,"",webOwner).statusCode()).isEqualTo(401);
        assertThat(request("POST","auth/refresh","{\"refreshToken\":\""+nativeRefresh+"\"}").statusCode()).isEqualTo(401);

        var newNative=request("POST","auth/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}");
        assertThat(newNative.statusCode()).isEqualTo(200);
        String[] teacherNative={"Authorization","Bearer "+field(newNative.body(),"accessToken")};
        var newWeb=request("POST","auth/web/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}",
                "Origin",ORIGIN,"Cookie",csrfCookie,csrfHeader,csrfToken);
        assertThat(newWeb.statusCode()).isEqualTo(200);
        String[] teacherWeb={"Origin",ORIGIN,"Cookie",csrfCookie+"; "+cookie(newWeb,"__Host-senf-access"),csrfHeader,csrfToken};
        var nativeProfile=request("GET","me/teacher-profile","",teacherNative);
        var webProfile=request("GET","auth/web/me/teacher-profile","",teacherWeb);
        assertThat(nativeProfile.statusCode()).isEqualTo(200);
        assertThat(webProfile.statusCode()).isEqualTo(200);
        assertThat(nativeProfile.body()).isEqualTo(webProfile.body()).contains("日本語","Synthetic cross-platform teacher");
        assertThat(nativeProfile.body().replaceAll("\\s+","")).contains("\"stagingOnly\":true","\"publicVisible\":false");
        Web revoker=admin();
        assertThat(request("POST",ROOT+id+"/revoke",revoke(0,code(revoker)),headers(revoker)).statusCode()).isEqualTo(200);
        assertThat(request("GET","me/teacher-profile","",teacherNative).statusCode()).isEqualTo(401);
        assertThat(request("GET","auth/web/me/teacher-profile","",teacherWeb).statusCode()).isEqualTo(401);
        var afterRevocation=request("POST","auth/login","{\"email\":\""+email+"\",\"password\":\""+PASSWORD+"\"}");
        assertThat(afterRevocation.statusCode()).isEqualTo(200);
        String[] revokedOwner={"Authorization","Bearer "+field(afterRevocation.body(),"accessToken")};
        assertThat(request("GET","me/teacher-profile","",revokedOwner).statusCode()).isEqualTo(403);
        assertThat(request("GET",nativePath,"",revokedOwner).body()).contains("APPROVED");
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?",String.class,applicant)).containsExactly("STUDENT");
    }

    @Test
    void protectedCatalogProvidesLocalizedTaxonomyOnly() throws Exception {
        UUID owner=user("STUDENT");
        var nativeLogin=request("POST","auth/login",credentials(owner,null));
        assertThat(nativeLogin.statusCode()).isEqualTo(200);
        String[] nativeAuth={"Authorization","Bearer "+field(nativeLogin.body(),"accessToken")};
        Web web=loginWeb(owner,null);
        String nativePath="me/catalog/categories", webPath="auth/web/me/catalog/categories";
        assertThat(request("GET",nativePath,"").statusCode()).isEqualTo(401);
        assertThat(request("GET",webPath,"",nativeAuth).statusCode()).isEqualTo(401);
        assertThat(request("GET",nativePath,"",headers(web)).statusCode()).isEqualTo(401);
        var categories=request("GET",nativePath+"?locale=fa-AF&limit=100","",nativeAuth);
        assertThat(categories.statusCode()).isEqualTo(200);
        assertThat(categories.headers().firstValue("Cache-Control")).hasValue("no-store");
        assertThat(categories.body()).contains("ریاضیات","زبان‌ها","mathematics");
        var webSubject=request("GET",webPath+"/languages/subjects?locale=ps-AF","",headers(web));
        var nativeSubject=request("GET",nativePath+"/languages/subjects?locale=ps-AF","",nativeAuth);
        assertThat(webSubject.statusCode()).isEqualTo(200);
        assertThat(nativeSubject.body()).isEqualTo(webSubject.body()).contains("پښتو","pashto");
        var paged=request("GET",nativePath+"?limit=1","",nativeAuth);
        assertThat(paged.body().replaceAll("\\s+","")).contains("\"nextOffset\":1");
        assertThat(request("GET",nativePath+"?locale=ja","",nativeAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",nativePath+"?limit=101","",nativeAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",nativePath+"?offset=-1","",nativeAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",nativePath+"/does-not-exist/subjects","",nativeAuth).statusCode()).isEqualTo(404);
        assertThat(request("POST",nativePath,"{}",nativeAuth).statusCode()).isEqualTo(403);
        assertThat(request("GET","catalog/categories","",nativeAuth).statusCode()).isIn(401,403);
        assertThat(request("GET","me/courses","",nativeAuth).statusCode()).isIn(401,403);
        UUID real=user("STUDENT");
        String realEmail=real+"@example.com";
        jdbc.update("UPDATE users SET email_normalized=? WHERE id=?",realEmail,real);
        var realLogin=request("POST","auth/login",credentials(real,null).replace("@example.invalid","@example.com"));
        assertThat(realLogin.statusCode()).isEqualTo(200);
        assertThat(request("GET",nativePath,"","Authorization","Bearer "+field(realLogin.body(),"accessToken")).statusCode()).isEqualTo(403);
    }

    private String[] nativeLogin(UUID user) throws Exception {
        var login=request("POST","auth/login",credentials(user,null));
        assertThat(login.statusCode()).isEqualTo(200);
        return new String[]{"Authorization","Bearer "+field(login.body(),"accessToken")};
    }

    private void activateFixture(UUID application) throws Exception {
        approve(application,admin());
        Web staff=admin();
        assertThat(request("POST",ROOT+application+"/activate",activation(2,code(staff)),headers(staff)).statusCode()).isEqualTo(200);
    }

    @Test
    void eligibleTeacherCourseDraftManagementIsPrivateVersionedAndRevocable() throws Exception {
        String nativePath="me/courses",webPath="auth/web/me/courses";
        String draft="""
                {"title":"Synthetic algebra","description":"Practice equations","categoryCode":"mathematics",
                "subjectCode":"algebra","classType":"PRIVATE","capacity":1,
                "languages":["日本語","دری","پښتو"],"learningObjectives":["Solve equations","Check solutions"]}
                """;
        UUID applicant=user("STUDENT"), app=application(applicant,true);
        assertThat(request("POST",nativePath,draft,nativeLogin(applicant)).statusCode()).isEqualTo(403);
        activateFixture(app);
        String[] owner=nativeLogin(applicant);
        Web ownerWeb=loginWeb(applicant,null);
        assertThat(request("GET",nativePath,"").statusCode()).isEqualTo(401);
        assertThat(request("GET",webPath,"",owner).statusCode()).isEqualTo(401);
        assertThat(request("POST",webPath,draft,"Origin",ORIGIN,"Cookie",ownerWeb.cookies()).statusCode()).isEqualTo(403);
        assertThat(request("POST",webPath,draft,"Origin","https://wrong.example.invalid","Cookie",ownerWeb.cookies(),ownerWeb.csrfHeader(),ownerWeb.csrf()).statusCode()).isEqualTo(403);
        assertThat(request("POST",nativePath,draft.replace("PRIVATE","RECORDED"),owner).statusCode()).isEqualTo(400);
        assertThat(request("POST",nativePath,draft.replace("\"capacity\":1","\"capacity\":2"),owner).statusCode()).isEqualTo(400);
        assertThat(request("POST",nativePath,draft.replace("algebra","pashto"),owner).statusCode()).isEqualTo(400);
        assertThat(request("POST",nativePath,draft.replace("\"日本語\",\"دری\",\"پښتو\"","\"English\",\"english\""),owner).statusCode()).isEqualTo(400);

        var created=request("POST",nativePath,draft,owner);
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(created.headers().firstValue("Cache-Control")).hasValue("no-store");
        String id=field(created.body(),"id");
        assertThat(created.body()).contains("日本語","دری","پښتو","Solve equations","DRAFT");
        assertThat(created.body().replaceAll("\\s+","")).contains("\"publicVisible\":false","\"version\":0");
        assertThat(request("GET",webPath+"/"+id,"",headers(ownerWeb)).body()).isEqualTo(created.body());
        assertThat(request("GET",nativePath+"?limit=100","",owner).body()).contains(id,"Synthetic algebra");
        assertThat(request("GET",nativePath+"?limit=101","",owner).statusCode()).isEqualTo(400);

        UUID second=user("STUDENT"), secondApp=application(second,true);
        activateFixture(secondApp);
        String[] other=nativeLogin(second);
        assertThat(request("GET",nativePath,"",other).body()).doesNotContain(id);
        assertThat(request("GET",nativePath+"/"+id,"",other).statusCode()).isEqualTo(404);
        String update=draft.strip().replaceFirst("\\{","{\"version\":0,").replace("PRIVATE","GROUP").replace("\"capacity\":1","\"capacity\":12");
        assertThat(request("PUT",nativePath+"/"+id,update,other).statusCode()).isEqualTo(404);
        assertThat(request("POST",nativePath+"/"+id+"/discard","{\"version\":0}",other).statusCode()).isEqualTo(404);
        var saved=request("PUT",webPath+"/"+id,update,headers(ownerWeb));
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(saved.body().replaceAll("\\s+","")).contains("\"classType\":\"GROUP\"","\"capacity\":12","\"version\":1");
        assertThat(request("PUT",nativePath+"/"+id,update,owner).statusCode()).isEqualTo(409);
        assertThat(request("POST",nativePath+"/"+id+"/discard","{\"version\":0}",owner).statusCode()).isEqualTo(409);
        assertThat(request("POST",nativePath+"/"+id+"/publish","{}",owner).statusCode()).isIn(401,403);
        assertThat(jdbc.queryForList("SELECT objective FROM course_learning_objectives WHERE course_id=? ORDER BY position",String.class,UUID.fromString(id)))
                .containsExactly("Solve equations","Check solutions");

        var disposable=request("POST",webPath,draft,headers(ownerWeb));
        assertThat(disposable.statusCode()).isEqualTo(201);
        String dispose=field(disposable.body(),"id");
        assertThat(request("POST",nativePath+"/"+dispose+"/discard","{\"version\":0}",owner).statusCode()).isEqualTo(204);
        assertThat(request("GET",nativePath+"/"+dispose,"",owner).statusCode()).isEqualTo(404);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM course_languages WHERE course_id=?",Long.class,UUID.fromString(dispose))).isZero();

        // A granted role is not sufficient without an independently approved and activated profile.
        UUID roleOnly=user("STUDENT");
        jdbc.update("UPDATE users SET age_band='AGE_18_PLUS',age_declared_at=CURRENT_TIMESTAMP,eligibility_state='ELIGIBLE' WHERE id=?",roleOnly);
        jdbc.update("INSERT INTO user_roles(user_id,role) VALUES (?,'TEACHER')",roleOnly);
        assertThat(request("GET",nativePath,"",nativeLogin(roleOnly)).statusCode()).isEqualTo(403);
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        assertThat(request("GET",nativePath+"/"+id,"",owner).statusCode()).isEqualTo(403);
        Web revoker=admin();
        assertThat(request("POST",ROOT+app+"/revoke",revoke(0,code(revoker)),headers(revoker)).statusCode()).isEqualTo(200);
        assertThat(request("GET",nativePath+"/"+id,"",owner).statusCode()).isEqualTo(401);
        assertThat(request("GET",webPath+"/"+id,"",headers(ownerWeb)).statusCode()).isEqualTo(401);
        assertThat(request("POST",nativePath,draft,nativeLogin(applicant)).statusCode()).isEqualTo(403);
        assertThat(jdbc.queryForMap("SELECT status,public_visible FROM courses WHERE id=?",UUID.fromString(id)))
                .containsEntry("status","DRAFT").containsEntry("public_visible",false);
    }

    @Test
    void courseReviewRequiresSubmissionCorrectionsFreshMfaAndCurrentEligibility() throws Exception {
        String nativePath="me/courses", webPath="auth/web/me/courses", adminPath="auth/web/admin/courses";
        String draft="""
                {"title":"Synthetic review course","description":"Live practice","categoryCode":"mathematics",
                "subjectCode":"algebra","classType":"GROUP","capacity":8,"languages":["دری"],"learningObjectives":["Solve equations"]}
                """;
        UUID applicant=user("STUDENT"), app=application(applicant,true);
        activateFixture(app);
        String[] owner=nativeLogin(applicant);
        Web webOwner=loginWeb(applicant,null);
        Web reviewer=admin();
        var empty=request("POST",nativePath,draft.replace("[\"Solve equations\"]","[]"),owner);
        assertThat(empty.statusCode()).isEqualTo(201);
        assertThat(request("POST",nativePath+"/"+field(empty.body(),"id")+"/submit","{\"version\":0}",owner).statusCode()).isEqualTo(409);
        var created=request("POST",nativePath,draft,owner);
        assertThat(created.statusCode()).isEqualTo(201);
        String id=field(created.body(),"id"), nativeCourse=nativePath+"/"+id, webCourse=webPath+"/"+id, adminCourse=adminPath+"/"+id;
        assertThat(request("GET",adminCourse,"",headers(reviewer)).statusCode()).isEqualTo(404);
        assertThat(request("POST",webCourse+"/submit","{\"version\":0}","Origin",ORIGIN,"Cookie",webOwner.cookies()).statusCode()).isEqualTo(403);
        assertThat(request("POST",nativeCourse+"/submit","{\"version\":1}",owner).statusCode()).isEqualTo(409);
        assertThat(request("POST",webCourse+"/submit","{\"version\":0}",headers(webOwner)).statusCode()).isEqualTo(200);
        assertThat(request("GET",adminPath,"",headers(reviewer)).body()).contains(id);
        assertThat(request("GET",adminCourse,"",owner).statusCode()).isIn(401,403);
        assertThat(request("GET",adminCourse,"",headers(webOwner)).statusCode()).isEqualTo(403);
        assertThat(request("GET",adminCourse,"",headers(reviewer)).body()).contains("SUBMITTED","Solve equations");
        String update=draft.strip().replaceFirst("\\{","{\"version\":1,");
        assertThat(request("PUT",nativeCourse,update,owner).statusCode()).isEqualTo(409);
        assertThat(request("POST",nativeCourse+"/discard","{\"version\":1}",owner).statusCode()).isEqualTo(409);
        assertThat(request("POST",adminCourse+"/decision",courseDecision(1,code(reviewer),"PUBLISHED","APPROVED_FOR_STAGING"),headers(reviewer)).statusCode()).isEqualTo(409);
        assertThat(request("POST",adminCourse+"/decision",courseDecision(1,reviewer.loginCode(),"CHANGES_REQUESTED","OBJECTIVES_UNCLEAR"),headers(reviewer)).statusCode()).isEqualTo(403);
        String correctionBody=courseDecision(1,code(reviewer),"CHANGES_REQUESTED","OBJECTIVES_UNCLEAR");
        assertThat(request("POST",adminCourse+"/decision",correctionBody,"Origin",ORIGIN,"Cookie",reviewer.cookies()).statusCode()).isEqualTo(403);
        assertThat(request("POST",adminCourse+"/decision",correctionBody,"Origin","https://wrong.example.invalid","Cookie",reviewer.cookies(),reviewer.csrfHeader(),reviewer.csrf()).statusCode()).isEqualTo(403);
        var correction=request("POST",adminCourse+"/decision",correctionBody,headers(reviewer));
        assertThat(correction.statusCode()).isEqualTo(200);
        assertThat(request("GET",nativeCourse,"",owner).body()).contains("CHANGES_REQUESTED","OBJECTIVES_UNCLEAR");
        assertThat(request("PUT",nativeCourse,update.replace("\"version\":1","\"version\":2"),owner).statusCode()).isEqualTo(200);
        assertThat(request("POST",nativeCourse+"/submit","{\"version\":3}",owner).statusCode()).isEqualTo(200);
        Web approver=admin();
        assertThat(request("POST",adminCourse+"/decision",courseDecision(1,code(approver),"APPROVED","CONTENT_ACCEPTED"),headers(approver)).statusCode()).isEqualTo(409);
        assertThat(request("POST",adminCourse+"/decision",courseDecision(4,code(approver),"APPROVED","CONTENT_ACCEPTED"),headers(approver)).statusCode()).isEqualTo(200);
        Web publisher=admin();
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        assertThat(request("POST",adminCourse+"/decision",courseDecision(5,code(publisher),"PUBLISHED","APPROVED_FOR_STAGING"),headers(publisher)).statusCode()).isEqualTo(409);
        jdbc.update("UPDATE users SET eligibility_state='ELIGIBLE' WHERE id=?",applicant);
        assertThat(request("POST",adminCourse+"/decision",courseDecision(5,code(publisher),"PUBLISHED","APPROVED_FOR_STAGING"),headers(publisher)).statusCode()).isEqualTo(200);
        assertThat(request("GET",webCourse,"",headers(webOwner)).body()).contains("PUBLISHED","APPROVED_FOR_STAGING","CONTENT_ACCEPTED","OBJECTIVES_UNCLEAR");
        assertThat(request("GET",nativePath,"",owner).body()).contains(id,"PUBLISHED");
        assertThat(request("GET","courses/"+id,"").statusCode()).isIn(401,403);
        assertThat(jdbc.queryForMap("SELECT status,version,public_visible FROM courses WHERE id=?",UUID.fromString(id)))
                .containsEntry("status","PUBLISHED").containsEntry("version",6L).containsEntry("public_visible",false);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM course_review_events WHERE course_id=?",Long.class,UUID.fromString(id))).isEqualTo(3L);

        // Discovery is a separate, authenticated projection of valid staged publications.
        UUID learner=user("STUDENT");
        String[] learnerAuth=nativeLogin(learner);
        assertThat(request("GET","me/discovery/courses","",learnerAuth).statusCode()).isEqualTo(403);
        jdbc.update("UPDATE users SET age_band='AGE_18_PLUS',age_declared_at=CURRENT_TIMESTAMP,eligibility_state='ELIGIBLE' WHERE id=?",learner);
        Web learnerWeb=loginWeb(learner,null);
        String discovery="me/discovery/courses", webDiscovery="auth/web/me/discovery/courses";
        String teacherId=jdbc.queryForObject("SELECT teacher_profile_id FROM courses WHERE id=?",UUID.class,UUID.fromString(id)).toString();
        assertThat(request("GET",discovery+"/"+id,"").statusCode()).isIn(401,403);
        assertThat(request("GET",webDiscovery+"/"+id,"",learnerAuth).statusCode()).isIn(401,403);
        assertThat(request("GET",discovery+"/"+id,"",headers(learnerWeb)).statusCode()).isIn(401,403);
        var found=request("GET",discovery+"?teacherId="+teacherId+"&category=mathematics&subject=algebra&classType=GROUP&language=%D8%AF%D8%B1%DB%8C&locale=fa-AF&limit=1","",learnerAuth);
        assertThat(found.statusCode()).isEqualTo(200);
        assertThat(found.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
        assertThat(found.body()).contains(id,teacherId,"Synthetic review course","ریاضی","stagingOnly","publicVisible")
                .doesNotContain("email","reviewHistory","reviewerUserId","applicationId","qualificationsSummary");
        var detail=request("GET",webDiscovery+"/"+id+"?locale=ar","",headers(learnerWeb));
        assertThat(detail.statusCode()).isEqualTo(200);
        assertThat(detail.body()).contains(id,"Solve equations","Live practice","الرياضيات").doesNotContain("reviewHistory","email");
        assertThat(request("GET",discovery+"?teacherId="+teacherId+"&q=unmatched","",learnerAuth).body()).doesNotContain(id);
        assertThat(request("GET",discovery+"?teacherId="+teacherId+"&language=Japanese","",learnerAuth).body()).doesNotContain(id);
        assertThat(request("GET",discovery+"?teacherId="+teacherId+"&classType=PRIVATE","",learnerAuth).body()).doesNotContain(id);
        assertThat(request("GET",discovery+"?teacherId="+teacherId+"&q=%25","",learnerAuth).body()).doesNotContain(id);
        assertThat(request("GET",discovery+"?limit=51","",learnerAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",discovery+"?subject=algebra","",learnerAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",discovery+"?locale=invalid","",learnerAuth).statusCode()).isEqualTo(400);
        assertThat(request("GET",discovery+"/bad-id","",learnerAuth).statusCode()).isEqualTo(400);
        assertThat(request("POST",discovery,"{}",learnerAuth).statusCode()).isIn(401,403);
        assertThat(request("GET","me/discovery/teachers?q=Synthetic%20review%20course","",learnerAuth).body()).contains(teacherId);
        var teacherDetail=request("GET","me/discovery/teachers/"+teacherId,"",learnerAuth);
        assertThat(teacherDetail.statusCode()).isEqualTo(200);
        assertThat(teacherDetail.body()).contains(teacherId,"courseCount","biography").doesNotContain("applicationId","email","reviewId","qualificationsSummary");
        assertThat(request("GET",discovery+"/"+field(empty.body(),"id"),"",learnerAuth).statusCode()).isEqualTo(404);
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",learner);
        assertThat(request("GET",discovery,"",learnerAuth).statusCode()).isEqualTo(403);
        jdbc.update("UPDATE users SET eligibility_state='ELIGIBLE' WHERE id=?",learner);
        jdbc.update("UPDATE users SET email_normalized=? WHERE id=?",learner+"@example.com",learner);
        assertThat(request("GET",discovery,"",learnerAuth).statusCode()).isEqualTo(403);
        jdbc.update("UPDATE users SET email_normalized=? WHERE id=?",learner+"@example.invalid",learner);
        jdbc.update("UPDATE users SET eligibility_state='RESTRICTED' WHERE id=?",applicant);
        assertThat(request("GET",discovery+"/"+id,"",learnerAuth).statusCode()).isEqualTo(404);
        assertThat(request("GET","me/discovery/teachers/"+teacherId,"",learnerAuth).statusCode()).isEqualTo(404);
        jdbc.update("UPDATE users SET eligibility_state='ELIGIBLE' WHERE id=?",applicant);
        jdbc.update("UPDATE education_subjects SET active=false WHERE category_code='mathematics' AND code='algebra'");
        try {
            assertThat(request("GET",discovery+"/"+id,"",learnerAuth).statusCode()).isEqualTo(404);
        } finally {
            jdbc.update("UPDATE education_subjects SET active=true WHERE category_code='mathematics' AND code='algebra'");
        }

        String rejectedId=field(request("POST",nativePath,draft,owner).body(),"id");
        assertThat(request("POST",nativePath+"/"+rejectedId+"/submit","{\"version\":0}",owner).statusCode()).isEqualTo(200);
        Web rejecter=admin();
        assertThat(request("POST",adminPath+"/"+rejectedId+"/decision",courseDecision(1,code(rejecter),"REJECTED","CONTENT_UNSUITABLE"),headers(rejecter)).statusCode()).isEqualTo(200);
        assertThat(request("POST",nativePath+"/"+rejectedId+"/submit","{\"version\":2}",owner).statusCode()).isEqualTo(409);
        assertThat(request("GET",discovery+"/"+rejectedId,"",learnerAuth).statusCode()).isEqualTo(404);
    }

    private static String courseDecision(long version,String code,String decision,String reason) {
        return "{\"version\":"+version+",\"mfaCode\":\""+code+"\",\"decision\":\""+decision+"\",\"reason\":\""+reason+"\"}";
    }

    private record Web(UUID id, byte[] seed, String loginCode, String cookies, String csrfHeader, String csrf) {}
}
