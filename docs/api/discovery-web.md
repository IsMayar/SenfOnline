# Phase 4.2 — Web discovery integration

Server opt-in: `SENF_WEB_DISCOVERY_ENABLED=true` in `apps/web/.env.local`,
requires existing web auth + exact trusted HTTPS origin and backend
`DISCOVERY_ENABLED=true` with Phase 3 dependencies. Default is disabled.
The same-origin proxy permits only bounded GET requests to discovery
list/detail and existing taxonomy. It forwards only approved cookies,
not native bearer credentials; no mutation or owner/admin access is granted.

Routes: /explore-courses, /explore-courses/{id}, /find-teachers,
 /find-teachers/{id}, /subject-categories. Home and account show the entries
only when enabled. All listing/detail data is loaded from the validated
backend; no mock public courses, reviews, prices or booking buttons.
Search and filters use URL query state; preferences supply the locale.
Four-language and light/dark support rely on existing shared preferences.
Teacher profiles only show available approved staging courses.
