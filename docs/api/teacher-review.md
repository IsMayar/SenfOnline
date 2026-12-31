# Phase 2.3 — Admin teacher review (synthetic-only)

Keep `TEACHER_REVIEW_ENABLED=false` outside isolated test environments.
Requires teacher application, session, admin account and staff MFA feature flags.
Both applicant and reviewer must be reserved `@example.invalid` synthetic accounts.
The reviewer must have a current active MFA-bound web session, ADMIN role and
`teacher:review` permission. A separate fresh authenticator code is mandatory for decisions.

Backend prefix: `/api/v1/auth/web/admin/teacher-applications`.
Browser access cookie only; mutations also require exact HTTPS Origin and CSRF token.
No native admin route is exposed. Phase 2.6 adds a separately flagged web proxy and UI.

| Method | Route suffix | Result |
| --- | --- | --- |
| GET | (none) | Submitted or decided summaries, paginated |
| GET | /{id} | Submitted or decided application and decision reason |
| POST | /{id}/decision | Atomically approve or reject a submitted version |

Queue accepts limit (1–100, default 25) and offset (0–10000, default 0),
and status (SUBMITTED default, APPROVED, REJECTED), ordered by submitted time and ID. Returns items with status and nextOffset or null.
Drafts, withdrawn applications, non-synthetic records and self-review are excluded.
This queue is a bounded offset-based staging view, not a stable snapshot.

Decision payload:
```json
{"version":1,"mfaCode":"123456","decision":"APPROVED","reason":"QUALIFICATIONS_ACCEPTED"}
```

Allowed rejection reasons: QUALIFICATIONS_INSUFFICIENT, INELIGIBLE,
INFORMATION_INCOMPLETE. Approval requires current eligible adult fixture
and complete subject/language data. A rejected application cannot reopen yet.
A review record includes reviewer, applicant, submitted version, outcome and
reason. The decision, application update, fresh TOTP consumption and security
audit event are atomic. The applicant's private GET now includes decisionCode.
No role, learning eligibility, public profile or teaching authorization changes.
Rate limits: 12 decisions per administrator and 60 per observed source per ten minutes.

## Phase 2.6 web administration

Set `SENF_WEB_TEACHER_ADMIN_ENABLED=true` only in isolated HTTPS synthetic test
environments, alongside the existing web authentication and teacher flags.
`/admin/sign-in` requires an existing enrolled administrator's password and TOTP.
`/admin/teacher-applications` lists submissions and decisions; the UUID detail
page exposes separate review and activation actions. Backend role, permission,
fresh MFA, CSRF and version checks remain authoritative. Codes are not persisted
in browser storage. Public teacher publication is not enabled.
