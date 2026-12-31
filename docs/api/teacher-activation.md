# Phase 2.4 — Private teacher activation and profile

Synthetic staging only. Keep TEACHER_ACTIVATION_ENABLED=false outside isolated
test environments. Requires teacher review and its prerequisite feature flags.
A review outcome alone never grants TEACHER. Independent synthetic administrator
activation requires ADMIN, teacher:activate, valid MFA-bound web session and a
fresh TOTP; applicant must be active, email-verified, eligible, self-declared adult,
reserved @example.invalid identity, have STUDENT role and no staff/TEACHER role.
No real adult identity or qualification verification is implemented.

## Backend routes

Admin cookie prefix: /api/v1/auth/web/admin/teacher-activations/{applicationId}.
All mutations require exact HTTPS Origin and CSRF header.

| Method | Suffix | Request | Result |
| --- | --- | --- | --- |
| GET | (none) | None | Approved application version and optional private profile |
| POST | /activate | version (application version), mfaCode | Active synthetic profile |
| POST | /revoke | version (profile version), mfaCode, reason | Revoked profile |

Allowed revocation reasons: ELIGIBILITY_LOST, POLICY_VIOLATION, USER_REQUEST,
REVIEW_REQUIRED. No self-activation or self-revocation. Only one activation per
application; reactivation requires a later design. Approved application revision
and positive review must correspond; labels must exist. Role grant/removal,
session invalidation, profile state and audit write are one transaction.
Mutations: 12 per administrator and 60 per observed source per ten minutes.

Private owner GET: /api/v1/me/teacher-profile (bearer) or
/api/v1/auth/web/me/teacher-profile (cookie). Requires a fresh active session,
current synthetic eligibility, TEACHER role with teacher:profile:read permission,
active profile and matching approval. Data: profile ID, display name snapshot,
approved application headline, biography, qualifications, experience, subjects,
languages, timestamps and state. Profile content is read-only in this increment;
professional fields use the approved application (which cannot be edited).
All profile responses are no-store and publicVisible=false. No public profile,
directory, teaching/course permissions, enrollment, or payment functionality.
An account suspension or eligibility loss denies private access at request time;
an admin can revoke even when eligibility is lost. Role changes invalidate all
existing teacher sessions, so sign in again after activation/revocation.

Phase 2.6 exposes activation and revocation through the separately enabled
web administrator detail screen. Review approval never activates a profile.
Each mutation requires a new MFA code and version; disabled activation reads
do not prevent reviewing submissions.
