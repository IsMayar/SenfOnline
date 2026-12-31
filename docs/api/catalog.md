# Phase 3.1 — Protected education catalog and live-course foundation

Catalog is disabled by default. For isolated synthetic staging only, use
`CATALOG_ENABLED=true` with session authentication enabled. Active, verified
`@example.invalid` accounts can read the non-personal taxonomy; this does not grant
teacher role, course authoring, enrollment or learning eligibility. Real users
and unauthenticated requests remain denied.

| Method | Native bearer route | Web cookie route |
| --- | --- | --- |
| GET | /api/v1/me/catalog/categories | /api/v1/auth/web/me/catalog/categories |
| GET | /api/v1/me/catalog/categories/{category}/subjects | /api/v1/auth/web/me/catalog/categories/{category}/subjects |

Both accept `locale=en|fa-AF|ps-AF|ar` (default en), `limit=1..100` (default 25)
and `offset=0..10000` (default 0). Active entries only, ordered by display
order and code. Missing translation falls back to English, then stable code.
A missing or inactive category returns 404. Malformed locale or pagination
returns 400. Session denial is 401; real account denial 403.
Responses use no-store and contain no account, teacher or course data.

Example:
```json
{"items":[{"code":"mathematics","name":"Mathematics"}],"nextOffset":null}
```

Next.js proxy access and native UI/client methods remain pending; no new
public/guest route or taxonomy administration API exists in this step.

## Schema (Flyway V012)

- `education_categories` / `education_subjects`: stable codes, display order and
  active status; subjects are scoped to a category. 16 initial broad categories,
  40 starter subjects, including other education and other languages. The
  taxonomy is extensible, not an exhaustive list of permitted teaching topics.
- Translation tables: one display name per supported interface locale.
- `courses`: private synthetic draft, teacher profile foreign key, category and
  subject compound foreign key, title, optional description, private/group
  class type, capacity, version and timestamps. Status restricted to DRAFT;
  public visibility is false. Neither teacher role nor a historical profile
  FK alone authorizes future course writes. The next service must lock and
  revalidate the active profile, active account, current eligibility, session
  and permission in every operation, and reject inactive taxonomy for creation.
- `course_languages`: any nonblank Unicode label (up to 120 characters),
  case-insensitive uniqueness per course. Teaching languages are not confined
  to interface locales.

Initial capacity decision for test drafts: private exactly 1, group 2–50.
This is a provisional technical limit; adjust via a reviewed migration if
business requirements differ. Course publication, review policies, classes,
schedule, consent-based session recordings, enrollments, prices, purchases,
billing, and payouts are explicitly deferred. No prerecorded course mode.
