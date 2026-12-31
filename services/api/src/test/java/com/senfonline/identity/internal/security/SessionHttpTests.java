package com.senfonline.identity.internal.security;

import com.senfonline.identity.internal.registration.VerificationTokens;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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
        "senfonline.sessions.web-origin=https://staging.example.invalid"
})
@EnabledIfEnvironmentVariable(named = "SENF_DB_SMOKE", matches = "true")
class SessionHttpTests {
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient client = HttpClient.newHttpClient();
    private final Argon2PasswordEncoder encoder = new Argon2PasswordEncoder(16, 32, 1, 19 * 1024, 2);
    private static final String PASSWORD = "synthetic-long-password";

    private String createUser(boolean verified) {
        String email = UUID.randomUUID() + "@example.invalid";
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO users (id, email_normalized, password_hash, display_name, status, email_verified_at)
                VALUES (?, ?, ?, 'Synthetic learner', ?, CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE NULL END)
                """, id, email, encoder.encode(PASSWORD), verified ? "ACTIVE" : "PENDING_VERIFICATION", verified);
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'STUDENT')", id);
        return email;
    }

    private HttpResponse<String> request(String verb, String path, String body, String... headers) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/" + path));
        if ("POST".equals(verb)) builder.header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        else if ("PUT".equals(verb)) builder.header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(body));
        else if ("DELETE".equals(verb)) builder.DELETE();
        else builder.GET();
        for (int i = 0; i < headers.length; i += 2) builder.header(headers[i], headers[i + 1]);
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String field(String json, String name) {
        Matcher matcher = Pattern.compile("\"" + name + "\"\\s*:\\s*\"([^\"]+)\"").matcher(json);
        if (!matcher.find()) throw new AssertionError("Expected JSON field " + name);
        return matcher.group(1);
    }

    private static String cookie(HttpResponse<?> response, String name) {
        return response.headers().allValues("set-cookie").stream().filter(c -> c.startsWith(name + "="))
                .findFirst().orElseThrow().split(";", 2)[0];
    }

    private static String loginBody(String email, String password) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}";
    }

    private static String tokenBody(String token) {
        return "{\"refreshToken\":\"" + token + "\"}";
    }

    @Test
    void catalogAndCourseRoutesAreDeniedByDefault() throws Exception {
        String email=createUser(true);
        var login=request("POST","auth/login",loginBody(email,PASSWORD));
        assertThat(login.statusCode()).isEqualTo(200);
        String access=field(login.body(),"accessToken");
        assertThat(request("GET","me/catalog/categories","","Authorization","Bearer "+access).statusCode()).isEqualTo(403);
        assertThat(request("GET","me/catalog/categories/languages/subjects","","Authorization","Bearer "+access).statusCode()).isEqualTo(403);
        assertThat(request("GET","me/courses","","Authorization","Bearer "+access).statusCode()).isIn(401,403);
        assertThat(request("GET","me/discovery/courses","","Authorization","Bearer "+access).statusCode()).isEqualTo(403);
        assertThat(request("GET","me/discovery/teachers","","Authorization","Bearer "+access).statusCode()).isEqualTo(403);
    }

    @Test
    void staffFailsClosedWhenMfaIsDisabled() throws Exception {
        String email = createUser(true);
        UUID id = jdbc.queryForObject("SELECT id FROM users WHERE email_normalized = ?", UUID.class, email);
        jdbc.update("INSERT INTO user_roles (user_id, role) VALUES (?, 'MODERATOR')", id);
        assertThat(request("POST", "auth/login", loginBody(email, PASSWORD)).statusCode()).isEqualTo(401);
        assertThat(jdbc.queryForList("SELECT event_type FROM security_audit_events WHERE user_id = ?", String.class, id))
                .containsExactly("STAFF_LOGIN_DENIED");
    }

    @Test
    void rotationReuseAndAccessRevocation() throws Exception {
        String email = createUser(true);
        HttpResponse<String> login = request("POST", "auth/login", loginBody(email, PASSWORD));
        assertThat(login.statusCode()).isEqualTo(200);
        String access = field(login.body(), "accessToken");
        String refresh = field(login.body(), "refreshToken");
        assertThat(login.headers().firstValue("cache-control").orElse("")).contains("no-store");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM auth_sessions WHERE refresh_token_hash = ?",
                Long.class, VerificationTokens.digest(refresh))).isEqualTo(1L);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + access).statusCode()).isEqualTo(200);
        HttpResponse<String> rotated = request("POST", "auth/refresh", tokenBody(refresh));
        assertThat(rotated.statusCode()).isEqualTo(200);
        String replacement = field(rotated.body(), "refreshToken");
        String newAccess = field(rotated.body(), "accessToken");
        assertThat(replacement).isNotEqualTo(refresh);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + access).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/refresh", tokenBody(refresh)).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/refresh", tokenBody(replacement)).statusCode()).isEqualTo(401);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + newAccess).statusCode()).isEqualTo(401);
    }

    @Test
    void logoutAndUnverifiedAccounts() throws Exception {
        String pending = createUser(false);
        assertThat(request("POST", "auth/login", loginBody(pending, PASSWORD)).statusCode()).isEqualTo(401);
        String email = createUser(true);
        assertThat(request("POST", "auth/login", loginBody(email, "incorrect")).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/login", loginBody("missing@example.invalid", PASSWORD)).statusCode()).isEqualTo(401);
        HttpResponse<String> login = request("POST", "auth/login", loginBody(email, PASSWORD));
        assertThat(login.statusCode()).isEqualTo(200);
        String refresh = field(login.body(), "refreshToken");
        String access = field(login.body(), "accessToken");
        assertThat(request("POST", "auth/logout", tokenBody(refresh)).statusCode()).isEqualTo(204);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + access).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/refresh", tokenBody(refresh)).statusCode()).isEqualTo(401);
    }

    @Test
    void tamperedJwtAndSuspendedAccountAreDenied() throws Exception {
        String email = createUser(true);
        HttpResponse<String> login = request("POST", "auth/login", loginBody(email, PASSWORD));
        assertThat(login.statusCode()).isEqualTo(200);
        String access = field(login.body(), "accessToken");
        String refresh = field(login.body(), "refreshToken");
        int dot = access.lastIndexOf('.') + 1;
        char replacement = access.charAt(dot) == 'a' ? 'b' : 'a';
        String tampered = access.substring(0, dot) + replacement + access.substring(dot + 1);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + tampered).statusCode()).isEqualTo(401);
        jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE email_normalized = ?", email);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + access).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/refresh", tokenBody(refresh)).statusCode()).isEqualTo(401);
    }

    @Test
    void accountSessionOwnershipAndPasswordChange() throws Exception {
        String email = createUser(true);
        String other = createUser(true);
        String first = field(request("POST", "auth/login", loginBody(email, PASSWORD)).body(), "accessToken");
        HttpResponse<String> secondLogin = request("POST", "auth/login", loginBody(email, PASSWORD));
        String second = field(secondLogin.body(), "accessToken");
        String otherAccess = field(request("POST", "auth/login", loginBody(other, PASSWORD)).body(), "accessToken");
        String otherId = field(request("GET", "me/sessions", "", "Authorization", "Bearer " + otherAccess).body(), "id");
        HttpResponse<String> own = request("GET", "me/sessions", "", "Authorization", "Bearer " + first);
        assertThat(own.statusCode()).isEqualTo(200);
        assertThat(own.body()).doesNotContain(otherId, "refreshToken", "password");
        assertThat(own.body()).contains("currentSession");
        assertThat(request("GET", "me/sessions", "").statusCode()).isEqualTo(401);
        assertThat(request("DELETE", "me/sessions/" + otherId, "", "Authorization", "Bearer " + first)
                .statusCode()).isEqualTo(404);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + otherAccess).statusCode()).isEqualTo(200);
        // Identify the second session through the stored refresh digest, never a raw stored token.
        UUID secondId = jdbc.queryForObject("SELECT id FROM auth_sessions WHERE refresh_token_hash = ?",
                UUID.class, VerificationTokens.digest(field(secondLogin.body(), "refreshToken")));
        assertThat(request("DELETE", "me/sessions/" + secondId, "", "Authorization", "Bearer " + first)
                .statusCode()).isEqualTo(204);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + second).statusCode()).isEqualTo(401);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + first).statusCode()).isEqualTo(200);
        HttpResponse<String> thirdLogin = request("POST", "auth/login", loginBody(email, PASSWORD));
        String third = field(thirdLogin.body(), "accessToken");
        String replacement = "synthetic-new-long-password";
        String wrong = """
                {"currentPassword":"incorrect","newPassword":"%s"}
                """.formatted(replacement);
        assertThat(request("POST", "me/password", wrong, "Authorization", "Bearer " + first)
                .statusCode()).isEqualTo(400);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + first).statusCode()).isEqualTo(200);
        String change = """
                {"currentPassword":"%s","newPassword":"%s"}
                """.formatted(PASSWORD, replacement);
        assertThat(request("POST", "me/password", change, "Authorization", "Bearer " + first)
                .statusCode()).isEqualTo(204);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + first).statusCode()).isEqualTo(401);
        assertThat(request("GET", "me", "", "Authorization", "Bearer " + third).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/refresh", tokenBody(field(thirdLogin.body(), "refreshToken")))
                .statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/login", loginBody(email, PASSWORD)).statusCode()).isEqualTo(401);
        assertThat(request("POST", "auth/login", loginBody(email, replacement)).statusCode()).isEqualTo(200);
        assertThat(jdbc.queryForList("""
                SELECT a.event_type FROM security_audit_events a JOIN users u ON u.id = a.user_id
                WHERE u.email_normalized = ?
                """, String.class, email)).contains("SESSION_REVOKED", "PASSWORD_CHANGED");
    }

    @Test
    void profilePreferencesAndPermissionsAreAccountScoped() throws Exception {
        String email = createUser(true);
        String other = createUser(true);
        String access = field(request("POST", "auth/login", loginBody(email, PASSWORD)).body(), "accessToken");
        UUID user = jdbc.queryForObject("SELECT id FROM users WHERE email_normalized = ?", UUID.class, email);
        UUID otherId = jdbc.queryForObject("SELECT id FROM users WHERE email_normalized = ?", UUID.class, other);
        String[] auth = {"Authorization", "Bearer " + access};
        assertThat(request("GET", "me/profile", "").statusCode()).isEqualTo(401);
        var initial = request("GET", "me/profile", "", auth);
        assertThat(initial.statusCode()).isEqualTo(200);
        assertThat(initial.body()).contains(user.toString(), "SYSTEM").doesNotContain(otherId.toString(), "password_hash");
        assertThat(request("GET", "me/permissions", "", auth).body()).contains("profile:read", "profile:write");
        String preferences = """
                {"displayName":"Fictional Learner","locale":"ps-AF","timeZone":"Asia/Kabul","theme":"DARK","version":0}
                """;
        assertThat(request("PUT", "me/profile", preferences, auth).statusCode()).isEqualTo(200);
        assertThat(request("GET", "me/profile", "", auth).body()).contains("Fictional Learner", "ps-AF", "Asia/Kabul", "DARK");
        assertThat(request("PUT", "me/profile", preferences, auth).statusCode()).isEqualTo(409);
        assertThat(request("PUT", "me/profile", preferences.replace("ps-AF", "xx").replace(":0", ":1"), auth)
                .statusCode()).isEqualTo(400);
        assertThat(request("PUT", "me/profile", preferences.replace("Asia/Kabul", "Not/AZone").replace(":0", ":1"), auth)
                .statusCode()).isEqualTo(400);
        String injected = """
                {"displayName":"Fictional Learner","locale":"ar","timeZone":"UTC","theme":"LIGHT","version":1,
                 "roles":["ADMIN"],"eligibilityState":"ELIGIBLE","id":"%s"}
                """.formatted(otherId);
        // Unknown fields may be rejected or ignored; they must never update protected fields.
        assertThat(request("PUT", "me/profile", injected, auth).statusCode()).isIn(200, 400);
        assertThat(jdbc.queryForList("SELECT role FROM user_roles WHERE user_id = ?", String.class, user))
                .containsExactly("STUDENT");
        assertThat(jdbc.queryForObject("SELECT eligibility_state FROM users WHERE id = ?", String.class, user))
                .isEqualTo("PENDING");
        assertThat(jdbc.queryForObject("SELECT display_name FROM users WHERE id = ?", String.class, otherId))
                .isEqualTo("Synthetic learner");
        // No cached role claim may authorize after an assignment is removed.
        jdbc.update("DELETE FROM user_roles WHERE user_id = ?", user);
        assertThat(request("GET", "me/profile", "", auth).statusCode()).isEqualTo(403);
        assertThat(request("PUT", "me/profile", preferences, auth).statusCode()).isEqualTo(403);
        assertThat(request("GET", "me/permissions", "", auth).body()).contains("[]");
        jdbc.update("UPDATE users SET status = 'SUSPENDED' WHERE id = ?", user);
        assertThat(request("GET", "me/profile", "", auth).statusCode()).isEqualTo(401);
    }

    @Test
    void webCookiesRequireCsrfAndOriginAndNeverExposeTokens() throws Exception {
        String email = createUser(true);
        String origin = "https://staging.example.invalid";
        assertThat(request("POST", "auth/web/login", loginBody(email, PASSWORD), "Origin", origin).statusCode())
                .isEqualTo(403);
        HttpResponse<String> csrf = request("GET", "auth/web/csrf", "");
        assertThat(csrf.statusCode()).isEqualTo(200);
        String csrfCookie = cookie(csrf, "__Host-senf-csrf");
        String csrfHeader = field(csrf.body(), "headerName");
        String csrfToken = field(csrf.body(), "token");
        assertThat(request("POST", "auth/web/login", loginBody(email, PASSWORD), "Origin", "https://evil.invalid",
                "Cookie", csrfCookie, csrfHeader, csrfToken).statusCode()).isEqualTo(403);
        HttpResponse<String> login = request("POST", "auth/web/login", loginBody(email, PASSWORD),
                "Origin", origin, "Cookie", csrfCookie, csrfHeader, csrfToken);
        assertThat(login.statusCode()).isEqualTo(200);
        assertThat(login.body()).doesNotContain("accessToken", "refreshToken");
        String accessCookie = cookie(login, "__Host-senf-access");
        String refreshCookie = cookie(login, "__Host-senf-refresh");
        assertThat(login.headers().allValues("set-cookie")).allSatisfy(value ->
                assertThat(value).contains("Secure", "HttpOnly", "SameSite=Strict"));
        assertThat(request("GET", "auth/web/me", "", "Cookie", accessCookie).statusCode()).isEqualTo(200);
        assertThat(request("GET", "me", "", "Cookie", accessCookie).statusCode()).isEqualTo(401);
        String cookies = csrfCookie + "; " + accessCookie + "; " + refreshCookie;
        String profile = """
                {"displayName":"Web Learner","locale":"fa-AF","timeZone":"Asia/Kabul","theme":"LIGHT","version":0}
                """;
        assertThat(request("GET", "auth/web/me/profile", "", "Cookie", accessCookie).statusCode()).isEqualTo(200);
        assertThat(request("PUT", "auth/web/me/profile", profile, "Origin", origin, "Cookie", cookies)
                .statusCode()).isEqualTo(403);
        assertThat(request("PUT", "auth/web/me/profile", profile, "Origin", "https://evil.invalid",
                "Cookie", cookies, csrfHeader, csrfToken).statusCode()).isEqualTo(403);
        assertThat(request("PUT", "auth/web/me/profile", profile, "Origin", origin,
                "Cookie", cookies, csrfHeader, csrfToken).statusCode()).isEqualTo(200);
        HttpResponse<String> webSessions = request("GET", "auth/web/me/sessions", "", "Cookie", accessCookie);
        assertThat(webSessions.statusCode()).isEqualTo(200);
        String ownId = field(webSessions.body(), "id");
        assertThat(request("DELETE", "auth/web/me/sessions/" + ownId, "", "Origin", origin, "Cookie", cookies)
                .statusCode()).isEqualTo(403);
        assertThat(request("DELETE", "auth/web/me/sessions/" + ownId, "", "Origin", "https://evil.invalid",
                "Cookie", cookies, csrfHeader, csrfToken).statusCode()).isEqualTo(403);
        assertThat(request("DELETE", "auth/web/me/sessions/" + ownId, "", "Origin", origin,
                "Cookie", cookies, csrfHeader, "invalid").statusCode()).isEqualTo(403);
        assertThat(request("GET", "auth/web/me", "", "Cookie", accessCookie).statusCode()).isEqualTo(200);
        assertThat(request("POST", "auth/web/logout", "{}", "Origin", origin, "Cookie", cookies).statusCode())
                .isEqualTo(403);
        HttpResponse<String> logout = request("POST", "auth/web/logout", "{}", "Origin", origin,
                "Cookie", cookies, csrfHeader, csrfToken);
        assertThat(logout.statusCode()).isEqualTo(204);
        assertThat(request("GET", "auth/web/me", "", "Cookie", accessCookie).statusCode()).isEqualTo(401);
    }
}
