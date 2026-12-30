# ADR 0004 — Feature-oriented repository structure

Status: Accepted for the Phase 1 development foundation.

## Context
The two application source directories contained route implementations, API calls, components, preferences, server policy and tests at the same level. The backend session package also contained tightly coupled MFA and privileged account operations. Future teacher and classroom features need a predictable structure without weakening authorization boundaries.

## Decision
Use source-root framework routing, feature-owned screens and transport, shared components, server-owned web proxy policy, separate test directories and small shared package entry points. Preserve public URLs and API contracts. Rename the cohesive Java session package to security, preserving package-private access. Keep the modular monolith, Maven structure, database migrations, package names, dependency versions and root orchestration files.

See [repository structure](../architecture/repository-structure.md).

## Consequences
Import and test paths change; public paths and runtime boundaries do not. Existing branches are historical. Further feature work starts from main. Future domain packages are introduced only with implemented functionality. Build and test checks are required before merging.
