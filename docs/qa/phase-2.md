# Phase 2 — Teacher management and approval

## 2.1 Foundation verification

- Run `./mvnw verify` from services/api with Java 21.
- With PostgreSQL and SENF_DB_SMOKE=true, run the same command against a disposable test database.
- Policy tests cover eligibility, applicant transitions, admin role, independent reviewer,
  fresh MFA and invalid review transitions.
- Schema tests cover draft defaults, uniqueness, required submission fields,
  self-review, mismatched applicant, unrestricted teaching languages, review
  uniqueness and absence of automatic teacher role assignment.
- Existing Spring Modulith boundary checks must pass.
- No new UI or endpoints are expected; V009 applies at backend startup.

## Pending

Private application APIs, admin review APIs, teacher activation, public profile,
web/mobile screens and production verification policy are subsequent increments.
