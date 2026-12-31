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
