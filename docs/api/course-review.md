# Phase 3.3 — Course submission, review and staging publication

Enable `COURSE_REVIEW_ENABLED=true` only on isolated synthetic staging, with
`COURSE_MANAGEMENT_ENABLED=true` and all existing catalog, teacher activation,
teacher review, MFA, administrator and session prerequisites. Default is off.
V014 retains existing drafts, adds status/timestamps, a review event table,
and the dedicated ADMIN capability `course:review`. No public visibility is
allowed by the database; PUBLISHED means **staging-only** in this release.

## Owner workflow

`POST /api/v1/me/courses/{id}/submit` (native bearer) or
`POST /api/v1/auth/web/me/courses/{id}/submit` (web cookie, Origin and CSRF).
Body: `{"version":0}` using the latest version. A course must have a nonblank
description, at least one objective and language, active taxonomy, valid live
class capacity, and an active approved eligible synthetic teacher. Submission
increments the version and locks editing until corrections are requested.

Existing owner list/detail endpoints now include all lifecycle states while
review is enabled. Detail includes `submittedAt`, `publishedAt` (nullable),
and `reviewHistory` (up to the latest 100 decisions, newest first; full
history retained in the database). Owner edits are allowed only in DRAFT
and CHANGES_REQUESTED; discard only in never-submitted DRAFT.
Rejected courses are terminal for this milestone. Approved and staged
published courses cannot be modified or deleted through these endpoints.

## Staff workflow

Web cookie only; recent enrolled MFA-backed ADMIN session plus dedicated
permission. Mutations also require a fresh unused MFA code, configured HTTPS
Origin and CSRF. No self-review or ordinary teacher/learner access.

| Method | Path |
| --- | --- |
| GET | /api/v1/auth/web/admin/courses?status=SUBMITTED&limit=25&offset=0 |
| GET | /api/v1/auth/web/admin/courses/{id} |
| POST | /api/v1/auth/web/admin/courses/{id}/decision |

Queue statuses: SUBMITTED, CHANGES_REQUESTED, REJECTED, APPROVED, PUBLISHED.
Never-submitted drafts are not visible to reviewers. Page limits 1–100;
offset 0–10000.

Decision request (example):
```json
{"version":1,"decision":"CHANGES_REQUESTED","reason":"OBJECTIVES_UNCLEAR","mfaCode":"123456"}
```

| From | Decision | Allowed reasons |
| --- | --- | --- |
| SUBMITTED | APPROVED | CONTENT_ACCEPTED |
| SUBMITTED | CHANGES_REQUESTED | DESCRIPTION_INCOMPLETE, OBJECTIVES_UNCLEAR, CONTENT_NEEDS_REVISION |
| SUBMITTED | REJECTED | POLICY_VIOLATION, CONTENT_UNSUITABLE |
| APPROVED | PUBLISHED | APPROVED_FOR_STAGING |

Corrections can be edited and resubmitted by the owner. Each transition
increments the version; administrator decisions record actor, reviewed version,
reason and time in a separate append-only-through-API history. Approval and
publication revalidate current teacher eligibility, active profile, complete
course data and taxonomy; publication also requires an approval event for the
immediately preceding version. Separate fresh MFA is required for each successful
decision, including staging publication.

Responses are no-store. Expected errors include 400 invalid decision/page,
401 unauthenticated, 403 unauthorized or MFA required, 404 inaccessible course,
409 stale version/incomplete/ineligible/invalid transition, 429 rate limited.
Submit is limited to 30/account and 150/source per 10 minutes; admin decisions
12/account and 60/source. No payments, scheduling, recordings, enrollment,
public search, notification delivery, free-text reviewer notes or UI wiring
are added here. Actual public publication requires future explicit launch gates.
