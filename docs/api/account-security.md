# M1.3b — Password recovery and account security

These routes use the existing identity schema, without payment or billing dependencies.

| Method | Path | Success |
| --- | --- | --- |
| POST | /api/v1/auth/password/forgot | 202 generic response |
| POST | /api/v1/auth/password/verify-reset-token | 204 |
| POST | /api/v1/auth/password/reset | 204 |
| GET | /api/v1/me/sessions | 200 |
| DELETE | /api/v1/me/sessions/{id} | 204 |
| POST | /api/v1/me/password | 204 |

For session listing, revocation and password changes, web clients use the same methods at
`/api/v1/auth/web/me/...`, with the secure HttpOnly access cookie. Web mutations require
the exact configured HTTPS Origin and the CSRF cookie/header pair. Mobile clients use
Authorization: Bearer and must not use browser cookies. All account routes are disabled
until session authentication is enabled; public recovery additionally requires registration,
sessions and PASSWORD_RECOVERY_ENABLED=true. Inconsistent flag configuration fails startup.

## Recovery

- Forgot accepts JSON `{"email":"user@example.invalid"}`. A valid email receives the same
  202 message whether the account exists, is ineligible or is locally address-throttled.
  Malformed input receives 400; source throttling receives 429.
- Verify reset token accepts JSON `{"token":"<emailed token>"}`. It returns 204 only for a live reset token of an active verified account, otherwise generic 400 (or 429). It is read-only, does not consume tokens, grant sessions or extend expiration, and shares the reset source rate budget.
- Reset accepts JSON `{"token":"<emailed token>","newPassword":"<new password>"}`.
  Passwords must be nonblank and 15–128 characters. Reset tokens have 256 random bits,
  are stored as SHA-256 digests, expire after 15 minutes, and are single use.
- A new request supersedes earlier unused reset tokens; only active, verified accounts
  can recover. Verification tokens cannot act as reset tokens. Password and token fields
  must not be logged. On success, invalidate outstanding tokens and revoke every session
  transactionally; the user must sign in again. Send a reset confirmation email.
- Forgot source limit: 20 per 10-minute fixed window; address: 3 per hour. Reset source
  limit (verification and reset combined): 30 per 10-minute window. Counters persist in PostgreSQL. Trusted ingress and
  abuse protection are required before enabling public traffic.
- The generic response prevents direct response-body enumeration; timing differences
  have not been measured or eliminated. SMTP uses an in-memory bounded executor and
  is best-effort. Durable encrypted email outbox, delivery retries, localization and
  timing/abuse tests remain pre-launch requirements.

Web and native routes follow forgot-password → verify-recovery-token → reset-password. The verified token is held in process memory only and never included in a navigation URL or persistent storage. Refreshing the web page or restarting the native app requires token re-entry. Reset independently checks the token again; successful reset consumes it atomically.

## Session management and password changes

- List returns `{"items":[{"id":"<uuid>","createdAt":"<timestamp>","expiresAt":"<timestamp>","deviceLabel":null,"currentSession":true}]}`.
  The newest 100 active, unexpired sessions are returned. Device labels are optional
  and currently may be null. Pagination/device metadata are follow-up work.
- Delete accepts an owned active session ID; it revokes its entire refresh family.
  Missing/already-revoked/other-user sessions return 404. A web self-revocation clears
  access and refresh cookies. No raw token or hash appears in the session list.
- Password change accepts `{"currentPassword":"<current>","newPassword":"<new>"}`.
  Enforces current password, different new password, and password length policy.
  A successful change invalidates outstanding verification/recovery tokens and all sessions.
  Clients clear local credentials and return to sign-in. Web auth cookies are cleared.
  Rate limit: 30 requests/source and 5/account per 10 minutes.
- Authentication errors return 401, CSRF/origin failures 403, malformed values 400,
  throttled mutations 429. JWT session revocation is checked against the database.
- Pending: audit events, security notification for authenticated password changes,
  web/mobile screens, SMTP tests, physical-device checks, review and production activation.

Reference: OWASP Forgot Password Cheat Sheet,
https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
