# Phase 3.2 — Protected teacher course drafts

Requires `COURSE_MANAGEMENT_ENABLED=true`, `CATALOG_ENABLED=true`, and the
existing session/teacher activation prerequisites. All are off by default.
Only isolated synthetic testing is supported. Every operation locks and
revalidates the active verified synthetic adult account, current session,
eligibility, dedicated `course:draft:manage` permission, current approved
review and active synthetic teacher profile. Ownership is derived exclusively
from the session; no owner or role can be supplied by clients.

Prefixes: `/api/v1/me/courses` (native bearer) and
`/api/v1/auth/web/me/courses` (web cookie; mutations require HTTPS Origin
and CSRF).

| Method | Suffix | Outcome |
| --- | --- | --- |
| GET | none | Owned draft summaries, limit 1–100 (25), offset 0–10000 (0) |
| GET | /{id} | Full owned draft |
| POST | none | Create a private draft (201, version 0) |
| PUT | /{id} | Replace draft fields/languages/objectives with current version |
| POST | /{id}/discard | Permanently discard an unsubmitted synthetic draft (204) |

Example creation:
```json
{
  "title": "Live algebra",
  "description": "Practice equations with a teacher.",
  "categoryCode": "mathematics",
  "subjectCode": "algebra",
  "classType": "GROUP",
  "capacity": 12,
  "languages": ["Dari", "Japanese"],
  "learningObjectives": ["Solve equations", "Check solutions"]
}
```
For PUT add the current integer `version`. For discard send only
`{"version":0}` (or the current version). Mutations are versioned and
rate limited (60 per account and 300 per observed source per 10 minutes).
Titles (160 chars), active category/subject pair, class type and capacity are
required. Description (4000 chars) and objectives (up to 20, 400 chars each)
can be omitted in meaning (null description / empty objective list).
At least one distinct language is required, up to 20 labels of 120 chars;
Unicode labels are unrestricted by interface locale. Private capacity 1;
group 2–50. Learning objective order is preserved; language order is
not significant. Each update replaces lists atomically.

No public identifiers of other accounts are returned. Unknown or foreign
course IDs return 404, stale versions 409, invalid fields 400, invalid
session 401, missing current teacher authorization 403. Responses are
no-store. Revocation blocks access to existing drafts without publishing
or deleting them. Taxonomy activity is revalidated on writes. Creation
cannot assign publication, role, ownership or arbitrary status. V013 adds
ordered objectives and the dedicated permission only.

With review disabled, only drafts are available. See [course review](course-review.md) for the gated Phase 3.3 lifecycle. No public published courses, enrollment, class scheduling,
recording, prices or billing. Frontend proxy/native integration and screens
are deferred to subsequent milestones. Owner discard is intentionally
permanent only for draft records; later lifecycle states will need separate
archive rules.
