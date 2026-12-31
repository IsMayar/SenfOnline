# Teacher application APIs — Phase 2.2 (synthetic only)

Disabled by default. Enable only in an isolated test environment with session authentication:
`TEACHER_APPLICATIONS_ENABLED=true`. No change to production account eligibility, payment,
teacher activation or public profile visibility. Only verified, active reserved
`@example.invalid` accounts may access this synthetic workflow. Draft creation, editing
and submission additionally require an eligible adult test fixture. Self-declared age
does not establish adult eligibility; real users cannot become eligible through these APIs.

## Routes

Native prefix: `/api/v1/me/teacher-application` (access bearer token).
Browser backend prefix: `/api/v1/auth/web/me/teacher-application` (access cookie,
exact HTTPS origin and CSRF header on mutations). Next.js proxy access and UI remain
disabled until a subsequent frontend milestone.

| Method | Suffix | Request | Result |
|---|---|---|---|
| GET | (none) | None | 200 current applicant's application, 404 if absent |
| POST | (none) | Empty | 201 blank DRAFT, 409 if already exists |
| PUT | (none) | Complete draft payload | 200 updated DRAFT |
| POST | /submit | version | 200 SUBMITTED |
| POST | /withdraw | version | 200 WITHDRAWN |

PUT replaces draft fields and subject/language lists atomically. Example payload:

```json
{
  "version": 0,
  "headline": "Synthetic mathematics teacher",
  "biography": "Synthetic biography",
  "qualificationsSummary": "Synthetic qualifications",
  "yearsExperience": 2,
  "subjects": ["Mathematics"],
  "languages": ["Dari", "Japanese"]
}
```

Each edit or transition increments version; stale versions return 409
`STALE_APPLICATION`. Submission requires all fields and nonempty subject/language lists.
Each list has at most 20 unique nonblank labels, up to 120 characters each;
headline 160, biography and qualifications 2000 each, experience 0–80 years.
No file uploads or identity-document collection. Response includes application id,
state, version, draft fields, lists and timestamps; no applicant/session identifiers.
Active synthetic owners may read/withdraw even if candidate eligibility is later removed.
Terminal applications cannot be reopened yet.

Problems: 400 invalid/incomplete, 401 invalid session, 403 unavailable/synthetic-only,
404 not found, 409 conflicts, 429 mutation throttle. Mutations are limited to 60 per
account and 300 per observed source per ten-minute fixed window; current account/session
rechecked inside the transaction. No public or admin routes added.

## Phase 2.5 — Protected web application

Next.js now exposes only the exact applicant routes through its existing same-origin
cookie/CSRF proxy, gated by server-side SENF_WEB_TEACHER_ENABLED=true and
SENF_WEB_AUTH_ENABLED=true. Admin routes remain blocked. Set these flags in
apps/web/.env.local only in protected synthetic testing; backend requires
TEACHER_APPLICATIONS_ENABLED=true. Private profile access additionally requires
the backend teacher review/activation flags and an activated synthetic fixture.
The existing 8 KiB proxy limit remains for auth; only the teacher draft PUT
allows 64 KiB for bounded multilingual JSON.

Pages: /become-a-teacher and /account/teacher-application. Both return 404 with
the web flags off. Signed-in applicants can save incomplete drafts, submit only
a complete saved revision, view review outcome, withdraw with confirmation, and
view their private activated read-only profile when authorized. No persistent
browser storage of application data, no arbitrary user IDs, no upload, public
publication or payment. The backend remains authoritative for all state and
eligibility, including synthetic-account-only access. On stale versions, reload
explicitly; no automatic mutation retry. Sign-in redirects to the existing account
page, where the teacher application link is available.

## Phase 2.7 — Protected native application

iOS/Android use the existing owner bearer routes through the serialized
NativeAuthClient; no new backend endpoint, schema, or dependency. Enable
`EXPO_PUBLIC_SENF_NATIVE_TEACHER_ENABLED=true` in apps/mobile/.env.local only
with the existing native auth flag and exact protected HTTPS origin.
The account page links to the application screen; disabled routes never call the API.
Draft validation is shared with web. A saved complete eligible draft can be
submitted, active drafts/submissions withdrawn after confirmation, and decided
applications and reasons read. Approval is not activation. The activated private
profile is loaded independently, and only active staging-only unpublished profiles
are displayed. Refresh the application after conflicts or failed mutations; writes
are not retried automatically. No data or tokens persisted by this feature.
