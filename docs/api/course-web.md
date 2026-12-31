# Course management web integration

One opt-in server-side flag, `SENF_WEB_COURSES_ENABLED=true`, enables the
protected web course screens and same-origin proxy paths alongside existing
auth/teacher flags. Staff review requires the additional teacher-admin flag.
The Spring service remains authoritative; UI role checks are navigation
convenience, not authorization. Enable only in synthetic staging with the
backend course-management and course-review flags. No native screens yet.

| Page | Purpose |
| --- | --- |
| /account/courses | Owned course list and pagination |
| /account/courses/new | Localized taxonomy and draft creation |
| /account/courses/{id} | Versioned edit, submit/resubmit, discard, review status/history |
| /admin/courses | Filtered, paginated staff review queue |
| /admin/courses/{id} | Review details, reason selection, fresh MFA decision and staging publish |

The proxy forwards only explicit GET/POST/PUT course routes, valid UUID
segments and catalog paths. GET list queries admit only bounded pagination,
approved locale or review status. Native bearer headers are never forwarded.
Owner course payloads are bounded to 128 KiB for Unicode content; decisions
remain limited to 8 KiB. Writes require exact HTTPS origin and backend CSRF.
No tokens or authenticator codes are kept in local browser storage.

All new interface copy is supplied in English, Dari, Pashto and Arabic,
with existing preferences/RTL/theme support. Language values and objectives
are user-entered, one per line. Previously inactive taxonomy codes remain
readable; choose an active category and subject before saving or submitting.
No prices, recorded course uploads, real publication or enrollment are enabled.
