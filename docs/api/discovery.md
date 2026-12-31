# Phase 4.1 — Protected course and teacher discovery

Opt in with `DISCOVERY_ENABLED=true` on isolated synthetic staging only.
Requires course review, management, catalog, teacher activation, and session
authentication with their existing prerequisites. Startup fails closed if the
dependency chain is invalid. No public routes or schema changes are introduced.

Every read requires a current verified, eligible synthetic adult account.
Minor/guardian discovery support and genuine public browsing remain release
gates. No learning entitlement, teacher role, contact information, enrollment,
payment, or recording access is granted by these endpoints.

| GET suffix | Response |
| --- | --- |
| /courses | Page of course cards |
| /courses/{id} | Course card, description, ordered objectives |
| /teachers | Page of teacher cards |
| /teachers/{id} | Teacher card and approved biography |

Native prefix: `/api/v1/me/discovery` (bearer only).
Web prefix: `/api/v1/auth/web/me/discovery` (access cookie only).
All reads use no-store. No writes; no anonymous access.

## Query parameters

List endpoints support `locale=en|fa-AF|ps-AF|ar`, `q` (literal
case-insensitive substring, up to 120 characters), `category`, `subject`
(subject requires category), `language` (exact case-insensitive teaching
label, arbitrary Unicode), `classType=PRIVATE|GROUP`, `limit=1..50`
(default 25), `offset=0..10000` (default 0).
Course list additionally supports `teacherId` (profile UUID) and
`sort=newest|title` (default newest). Teacher list is name-sorted; its
courseCount reflects matching eligible courses. Lists have deterministic
UUID tie-breaks, items, nextOffset (null at end) and explicit staging flags.
Detail endpoints accept locale. Category/subject names fall back to English
then stable code. Search spans course title/description, teacher display
name/headline, and localized taxonomy. No wildcard interpretation.

## Visibility

Both directories derive from currently valid staged publications only:
active taxonomy, complete course data, matching approval/publication review
events, active synthetic profile and current matching approved application,
verified active adult eligible synthetic teacher and teacher draft permission.
A teacher with no currently visible staged courses is omitted. No private
application IDs, reviewer IDs, emails, private profile versions, qualification
evidence, MFA, or owner/review details appear. Revocation, restriction, or
taxonomy deactivation removes records without changing publication state.
List/detail flags remain stagingOnly=true, publicVisible=false.

Invalid request 400; invalid session 401; denied 403; missing/ineligible item
404. Search is bounded paginated substring matching for synthetic staging;
production relevance, indexing, safety, data retention and load testing
remain pending. Web proxy/screens and native discovery screens follow.
