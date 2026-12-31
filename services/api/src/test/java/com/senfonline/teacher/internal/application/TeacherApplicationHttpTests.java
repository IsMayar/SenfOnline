package com.senfonline.teacher.internal.application;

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
        "senfonline.teacher-applications.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class TeacherApplicationHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient http = HttpClient.newHttpClient();
    private static final String PASSWORD = "synthetic-teacher-password";
    private static final String ORIGIN = "https://staging.example.invalid";
    private static final String PATH = "me/teacher-application";
    private static final String WEB = "auth/web/me/teacher-application";

    @BeforeEach
    void isolateSource() {
        jdbc.update("DELETE FROM registration_rate_limits WHERE scope IN ('login-source','teacher-application-source')");
    }

    private UUID user(String age, String eligibility, String domain) {
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO users (id,email_normalized,password_hash,display_name,status,email_verified_at,
                age_band,age_declared_at,eligibility_state)
                VALUES (?,?,?,'Synthetic teacher fixture','ACTIVE',CURRENT_TIMESTAMP,?,CURRENT_TIMESTAMP,?)
                """, id, id + "@" + domain, new Argon2PasswordEncoder(16,32,1,19*1024,2).encode(PASSWORD), age, eligibility);
        jdbc.update("INSERT INTO user_roles (user_id,role) VALUES (?, 'STUDENT')", id);
        return id;
    }

    private String credentials(UUID id, String domain) {
        return "{\"email\":\"" + id + "@" + domain + "\",\"password\":\"" + PASSWORD + "\"}";
    }
    private String[] auth(UUID id, String domain) throws Exception {
        var login = request("POST", "auth/login", credentials(id, domain));
        assertThat(login.statusCode()).isEqualTo(200);
        return new String[]{"Authorization", "Bearer " + field(login.body(), "accessToken")};
    }
    private HttpResponse<String> request(String method, String path, String body, String... headers) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/" + path));
        if ("GET".equals(method)) builder.GET();
        else builder.header("Content-Type","application/json").method(method, HttpRequest.BodyPublishers.ofString(body));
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
    private static String version(int v) { return "{\"version\":" + v + "}"; }
    private static String draft(String languages) {
        return """
                {"version":0,"headline":"Synthetic math teacher","biography":"Synthetic biography",
                "qualificationsSummary":"Synthetic qualification","yearsExperience":2,
                "subjects":["Mathematics"],"languages":%s}
                """.formatted(languages);
    }

    @Test
    void applicationLifecycleIsPrivateVersionedAndNeverGrantsTeachingRole() throws Exception {
        UUID owner = user("AGE_18_PLUS","ELIGIBLE","example.invalid");
        UUID other = user("AGE_18_PLUS","ELIGIBLE","example.invalid");
        var a = auth(owner,"example.invalid");
        var b = auth(other,"example.invalid");
        assertThat(request("GET",PATH,"").statusCode()).isEqualTo(401);
        assertThat(request("GET",PATH,"",a).statusCode()).isEqualTo(404);
        var created = request("POST",PATH,"{}",a);
        assertThat(created.statusCode()).isEqualTo(201);
        assertThat(created.headers().firstValue("Cache-Control")).hasValue("no-store");
        assertThat(created.body()).contains("DRAFT");
        String id = field(created.body(),"id");
        assertThat(request("POST",PATH,"{}",a).statusCode()).isEqualTo(409);
        assertThat(request("GET",PATH,"",b).statusCode()).isEqualTo(404);
        assertThat(request("POST",PATH+"/submit",version(0),b).statusCode()).isEqualTo(404);
        assertThat(request("POST",PATH+"/submit",version(0),a).statusCode()).isEqualTo(400);
        assertThat(request("PUT",PATH,draft("[\"Japanese\",\"japanese\"]"),a).statusCode()).isEqualTo(400);
        var saved = request("PUT",PATH,draft("[\"Japanese\",\"Pashto\"]"),a);
        assertThat(saved.statusCode()).isEqualTo(200);
        assertThat(saved.body()).contains(id,"Japanese","Pashto","Mathematics");
        assertThat(request("PUT",PATH,draft("[\"Japanese\"]"),a).statusCode()).isEqualTo(409);
        assertThat(request("POST",PATH+"/submit",version(0),a).statusCode()).isEqualTo(409);
        assertThat(request("POST",PATH+"/submit",version(1),a).body()).contains("SUBMITTED");
        assertThat(request("PUT",PATH,draft("[\"Japanese\"]").replace("\"version\":0","\"version\":2"),a).statusCode()).isEqualTo(409);
        assertThat(request("POST",PATH+"/withdraw",version(2),a).body()).contains("WITHDRAWN");
        assertThat(request("POST",PATH+"/submit",version(3),a).statusCode()).isEqualTo(409);
        assertThat(request("GET",PATH,"",b).statusCode()).isEqualTo(404);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id=?", String.class, owner)).containsExactly("STUDENT");
    }

    @Test
    void pendingAdultsMinorsAndNonSyntheticAccountsCannotApply() throws Exception {
        UUID pending = user("AGE_18_PLUS","PENDING","example.invalid");
        UUID minor = user("AGE_13_17","GUARDIAN_REQUIRED","example.invalid");
        UUID realDomain = user("AGE_18_PLUS","ELIGIBLE","example.com");
        assertThat(request("POST",PATH,"{}",auth(pending,"example.invalid")).statusCode()).isEqualTo(403);
        assertThat(request("POST",PATH,"{}",auth(minor,"example.invalid")).statusCode()).isEqualTo(403);
        assertThat(request("POST",PATH,"{}",auth(realDomain,"example.com")).statusCode()).isEqualTo(403);
    }

    @Test
    void webMutationsRequireCsrfAndExactOrigin() throws Exception {
        UUID owner = user("AGE_18_PLUS","ELIGIBLE","example.invalid");
        var csrf = request("GET","auth/web/csrf","");
        String csrfCookie = cookie(csrf,"__Host-senf-csrf"), header = field(csrf.body(),"headerName"), token = field(csrf.body(),"token");
        var login = request("POST","auth/web/login",credentials(owner,"example.invalid"), "Origin",ORIGIN,"Cookie",csrfCookie,header,token);
        assertThat(login.statusCode()).isEqualTo(200);
        String cookies = csrfCookie + "; " + cookie(login,"__Host-senf-access");
        assertThat(request("POST",WEB,"{}","Origin",ORIGIN,"Cookie",cookies).statusCode()).isEqualTo(403);
        assertThat(request("POST",WEB,"{}","Origin","https://evil.invalid","Cookie",cookies,header,token).statusCode()).isEqualTo(403);
        assertThat(request("POST",WEB,"{}","Origin",ORIGIN,"Cookie",cookies,header,token).statusCode()).isEqualTo(201);
        assertThat(request("GET",WEB,"","Cookie",cookies).statusCode()).isEqualTo(200);
        assertThat(request("POST",WEB+"/withdraw",version(0),"Origin",ORIGIN,"Cookie",cookies,header,token).body()).contains("WITHDRAWN");
    }
}
