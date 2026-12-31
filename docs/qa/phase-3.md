# Phase 3 — Course management QA

## 3.1 — Catalog foundation

- Flyway V012 applies after V011, including four localized taxonomy variants.
- PostgreSQL schema tests cover seeded taxonomy and extensibility, private/group
  rules, profile and category/subject references, Unicode course-language
  labels and duplicate denial, and prohibition of publication.
- HTTP integration tests cover default-disabled catalog, protected native bearer
  and web cookie transport, localized data parity, bounds, missing category,
  non-synthetic denial, no-store, and denial of catalog mutations/course routes.
- Unit policy tests cover private/group capacity. Existing CI regression suites
  must pass before merging.
- No UI, public discovery, active teaching, recording or payment tests in this
  foundation stage. Real browser/device verification remains open from Phase 2.

## 3.2 — Teacher-owned course drafts
- Native and cookie HTTP tests cover actual approved and activated teachers,
  anonymous/unapproved/role-only denial, owner isolation, CSRF and wrong Origin,
  private/group constraints, invalid taxonomy, duplicate languages, ordered
  objectives, optimistic version conflict, discard and cascade, and eligibility
  loss/revocation with preserved private draft.
- V013 adds a dedicated teacher capability and ordered objectives.
- No frontend or physical device tests yet; no production launch.

## 3.3 — Course submission and review
- V014 extends private status lifecycle, review history and dedicated staff permission.
- HTTP integration covers incomplete submission, ownership/auth transport, CSRF,
  draft privacy, correction/edit/resubmit, stale versions, terminal rejection,
  approval and staging-only publication, MFA replay denial and teacher eligibility
  revalidation. Database retains the synthetic-only and non-public constraints.
- Production publication, catalog discovery and frontend integration remain gated.
