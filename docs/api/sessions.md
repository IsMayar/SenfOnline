# M1.3a — JWT sessions, login, refresh, logout

Default OFF; do not expose to public users. Set SESSION_AUTH_ENABLED=true, a unique random base64 signing key (at least 32 bytes) in SESSION_SIGNING_KEY, and an exact HTTPS origin in SESSION_WEB_ORIGIN. The HMAC key is a development baseline; production key rotation and audit/security review remain gates. No token is logged or stored in plaintext.

## Mobile transport

| Route | Input | Output |
|---|---|---|
| POST /api/v1/auth/login | email, password | 200 accessToken, refreshToken, expiresIn, refreshExpiresAt; generic 401 on failure |
| POST /api/v1/auth/refresh | refreshToken | 200 rotated token pair, or 401 |
| POST /api/v1/auth/logout | refreshToken | 204, family revoked if found |
| GET /api/v1/me | Authorization: Bearer access token | 200 minimal account DTO or 401 |

Native clients must hold access tokens in memory, refresh in SecureStore, and implement single-flight refresh before integration. No cookie credentials accepted for mobile protected reads.

## Web transport

| Route | Input | Output |
|---|---|---|
| GET /api/v1/auth/web/csrf | same-origin | masked CSRF token, header name and Secure HttpOnly CSRF cookie |
| POST /api/v1/auth/web/login | email, password, Origin, CSRF header and cookie | 200 status; Secure HttpOnly SameSite=Strict host cookies |
| POST /api/v1/auth/web/refresh | Origin, CSRF header and refresh cookie | 200 rotated cookies or 401 + cleared tokens |
| POST /api/v1/auth/web/logout | Origin, CSRF header and refresh cookie | 204 + cleared tokens |
| GET /api/v1/auth/web/me | access cookie | current minimal account DTO |

Use HTTPS and a same-origin Next.js proxy. Web token values are not in response JSON. Browser CSRF header must be set from the no-store CSRF response; no localStorage token storage.

## Security behavior
- Verify Argon2id credentials, canonical email, ACTIVE and verified status; same generic failure. Source and account rate limits persisted.
- Access JWT HS256, issuer/audience/kind, subject, session ID, unique ID, issue and expiry. Ten-minute lifetime capped by session expiry. Each token validation checks authoritative unrevoked session and current account status.
- Opaque 32-byte refresh token, SHA-256 digest stored. Absolute family lifetime 30 days. Lock user before token, issue replacement and revoke prior row in one transaction. Replay of previously rotated token revokes entire family; old access immediately denied. Single-flight refresh is required to avoid legitimate parallel refresh triggering revocation.
- Logout revokes the family. No entitlement, teacher approval, administrator privileges or enrollment granted by authentication.
- Scope: password reset, session list/revoke, admin MFA, reset-notification flow, full access policy, production signing-key rotation, translation, audit and physical-device integration remain future steps. Public launch blocked.
