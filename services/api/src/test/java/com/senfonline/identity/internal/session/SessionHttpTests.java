package com.senfonline.identity.internal.session;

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
        assertThat(request("POST", "auth/web/logout", "{}", "Origin", origin, "Cookie", cookies).statusCode())
                .isEqualTo(403);
        HttpResponse<String> logout = request("POST", "auth/web/logout", "{}", "Origin", origin,
                "Cookie", cookies, csrfHeader, csrfToken);
        assertThat(logout.statusCode()).isEqualTo(204);
        assertThat(request("GET", "auth/web/me", "", "Cookie", accessCookie).statusCode()).isEqualTo(401);
    }
}
