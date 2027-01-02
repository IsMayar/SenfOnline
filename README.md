# SenfOnline

Live education marketplace for Afghanistan and international students. This repository is the **Phase 4 development foundation**, including protected synthetic teacher onboarding and web/native course management and protected discovery APIs and web screens; not the complete platform.

## Workspace
- `apps/web` — Next.js / React
- `apps/mobile` — Expo / React Native
- `services/api` — Spring Boot modular monolith, PostgreSQL and Flyway
- `packages/` — shared design tokens, localization and typed API client
- `docs/` — architecture, API and QA gates
- `compose.yaml` — local PostgreSQL infrastructure

See [the repository structure and naming guide](docs/architecture/repository-structure.md) and [local development guide](docs/development/local-development.md).

## Repository checks

Run `pnpm structure:check`, `pnpm typecheck`, `pnpm lint` and `pnpm test` from the root.

## Local development
Prerequisites: supported Node 22.13+ (or 24), pnpm 11.25.0, Java 21, Docker Compose, and physical iOS/Android developer tooling as applicable.

1. Copy `.env.example` to `.env` and choose a local database password; set `DB_PASSWORD` to the same password.
2. Run `docker compose up -d postgres`.
3. Export the local backend environment variables (e.g. `set -a; source .env; set +a` in bash).
4. Run `cd services/api && ./mvnw spring-boot:run`.
5. From root, run `pnpm install --frozen-lockfile`, then `pnpm --filter @senfonline/web dev` and `pnpm --filter @senfonline/mobile dev`.
6. Check `http://localhost:8080/api/v1/health` and the local web development URL.

Use synthetic test data only. Credentials and private files must not be committed. Production hosting, payments, billing, payouts, certificates, and all commercial activation remain deferred. No prerecorded course uploads.
