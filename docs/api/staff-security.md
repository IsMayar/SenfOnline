# M1.4b.1 — Staff MFA verification and security audit foundation

Status: backend implementation for protected staging tests. **Do not enable in production.**
There is no staff enrollment, role-management, account-suspension, guardian-verification
or privileged action API in this milestone.

## Staff access
- ADMIN, TEACHER_REVIEWER, MODERATOR, SUPPORT and AUDITOR require MFA, even if the
  user also has STUDENT, TEACHER or GUARDIAN roles. Staff accounts fail closed when
  STAFF_MFA_ENABLED is false (default), or no active confirmed factor is available.
- Native and web login JSON accepts an optional six-digit string `mfaCode` along with
  email and password. Staff receive the same generic 401 for missing/invalid credentials,
  factor not provisioned, or invalid/replayed codes. Ordinary login is unchanged.
- Once the password has been verified, an active confirmed factor must verify successfully,
  under the same account row lock as issuance. Uses RFC 6238 HMAC-SHA1, 30-second steps
  and six digits, with one previous/next step allowed for clock drift. The highest consumed
  time step is durably stored; the same or older step cannot be reused. Existing login
  throttles (30/source and 8/account per ten-minute fixed window) also limit MFA attempts.
- The V005 factor record holds a 20-byte secret encrypted with AES-256-GCM, a 12-byte
  nonce and 16-byte tag. AAD binds the ciphertext to the user and factor identifiers.
  Staff require a separate random 32-byte base64 encryption key from a secret manager;
  do not reuse the signing key. No real seed or key is committed. No public enrollment route.
- Staff refresh families expire after eight hours; access JWTs remain ten minutes or less.
  Refresh rotation preserves the factor association and expiry. Each access-token validation
  checks current role requirements and factor revocation in PostgreSQL; refresh checks again
  under the account lock. An old ordinary session cannot be used after promotion to staff.
  Revocation of a factor invalidates its bound access and refresh tokens.
- Explicit CSRF and Origin checks still apply to web login and browser mutations.
- Provisioning and role assignment must in the future be operated through a reviewed,
  authenticated workflow that locks the user's row and revokes all sessions on role/factor
  changes. Direct DB operations in tests only model those transitions; do not perform
  ad-hoc provisioning in production. No staff actions can be performed merely by
  possessing a staff role or completing this login.

## Audit
V005 adds security_audit_events. The application writes typed events for staff login
success or MFA denial (after valid password), successful password reset, successful
authenticated password change, and explicit own-session revocation. The event and the
associated operation commit together. No secrets, email addresses, request bodies, IPs
or free-form data are placed in the audit event. No public audit API is provided.

Audit records are not yet a tamper-evident external log. DB application permissions,
immutable export, retention, privacy controls, alerts, failed-password and other
security events, and operational monitoring remain release blockers.

## QA and release blockers
- Synthetic RFC test vectors, staff factor test fixture, ordinary-session promotion denial,
  disabled MFA denial, invalid/missing/replayed codes, rotation and revoked-factor denial.
- Review key management, authenticator enrollment/confirmation, lost-device recovery,
  migration/revocation of existing staff sessions, concurrent/abuse tests, HTTPS and timing.
- TOTP is not phishing-resistant. Evaluate WebAuthn/passkeys or managed workforce identity
  before public launch; the current verification foundation is not a production MFA rollout.
- Next: reviewed privileged authorization and suspension/reinstatement; guardian account
  eligibility/consent and minors' privacy policy; web/mobile UX and staging tests.
- No payment changes.

References:
- RFC 6238: https://www.rfc-editor.org/rfc/rfc6238
- NIST SP 800-63B-4: https://pages.nist.gov/800-63-4/sp800-63b/authenticators/
