# Phase 2.3 — Admin teacher review (synthetic-only)

Keep `TEACHER_REVIEW_ENABLED=false` outside isolated test environments.
Requires teacher application, session, admin account and staff MFA feature flags.
Both applicant and reviewer must be reserved `@example.invalid` synthetic accounts.
The reviewer must have a current active MFA-bound web session, ADMIN role and
`teacher:review` permission. A separate fresh authenticator code is mandatory for decisions.

Backend prefix: `/api/v1/auth/web/admin/teacher-applications`.
Browser access cookie only; mutations also require exact HTTPS Origin and CSRF token.
No native admin route, Next.js proxy route, or UI is exposed yet.

| Method | Route suffix | Result |
| --- | --- | --- |
| GET | (none) | Pending submission summaries, paginated |
| GET | /{id} | Submitted or decided application and decision reason |
| POST | /{id}/decision | Atomically approve or reject a submitted version |

Queue accepts limit (1–100, default 25) and offset (0–10000, default 0),
ordered by submitted time and ID. Returns items and nextOffset or null.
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
