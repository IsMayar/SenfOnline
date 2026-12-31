# ADR 0005 — Standardize the evolving domain structure

Status: Accepted for ongoing Phase 3 development.

The original feature-oriented monorepo remains the foundation (ADR 0004).
As teacher onboarding, staff review and courses were implemented, some
shared form validation, server feature gates, API infrastructure and
route groups drifted from the intended boundaries.

We align both clients' domain naming, separate Next.js administrator
route groups, extract shared API contracts and form validation into the
shared package, move shared app transport out of auth UI, place server-only
configuration with the server, and split backend catalog implementation into
taxonomy and course packages. Review authorization is named for its
teacher and course administrative responsibilities. No framework, package
manager, dependency, database migration, public route or business behavior
is changed. Existing Java security package-private boundaries remain intact.

The authoritative tree and file conventions are in
[repository structure](../architecture/repository-structure.md). A
tracked-file structure check runs in CI. Platform-native visual
verification remains separate from this refactor.
