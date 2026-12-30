# Repository structure and placement rules

SenfOnline uses a pnpm/Turborepo monorepo for the two React clients and shared TypeScript libraries, and a Maven-managed Spring Boot modular monolith. Keep dependencies and runtime boundaries explicit; do not add empty placeholder modules.

```text
SenfOnline/
├── .github/workflows/       # Continuous integration
├── apps/
│   ├── web/                 # Next.js React website and browser application
│   │   ├── public/          # Public brand assets and licensed web fonts
│   │   ├── src/
│   │   │   ├── app/         # Thin Next.js routes, root layout and global CSS
│   │   │   │   ├── (public)/
│   │   │   │   ├── (auth)/
│   │   │   │   ├── (account)/
│   │   │   │   └── api/senf/[...path]/route.ts
│   │   │   ├── components/brand/
│   │   │   ├── features/    # Auth, account, discovery and preferences
│   │   │   └── server/auth/ # Server-only proxy policy
│   │   └── tests/unit/
│   └── mobile/              # Expo / React Native iOS and Android
│       ├── assets/brand/    # Native application icon and brand symbol
│       └── src/
│           ├── app/         # Thin Expo Router routes and layout
│           │   ├── (public)/
│           │   ├── (auth)/
│           │   └── (account)/
│           ├── components/  # Reusable native UI and screen layout
│           └── features/    # Auth, account, discovery and preferences
├── packages/
│   ├── api-client/          # Platform-independent contracts / native transport
│   │   ├── src/auth/
│   │   ├── src/health/
│   │   └── tests/
│   ├── design-tokens/       # Shared semantic brand/theme/typography tokens
│   └── i18n/                # Supported UI locales and translated feature copy
│       └── src/messages/
├── services/
│   └── api/                 # Spring Boot Java 21 backend
│       ├── src/main/java/com/senfonline/
│       │   ├── identity/    # Public identity module contracts
│       │   │   └── internal/
│       │   │       ├── audit/
│       │   │       ├── guardian/
│       │   │       ├── profile/
│       │   │       ├── registration/
│       │   │       └── security/
│       │   └── platform/    # Health and cross-cutting HTTP security
│       ├── src/main/resources/db/migration/
│       └── src/test/java/   # Mirrors main Java package structure
├── docs/
│   ├── adr/                 # Architecture decision records
│   ├── api/                 # HTTP contracts and integration notes
│   ├── architecture/
│   ├── development/
│   └── qa/
├── compose.yaml             # Local development PostgreSQL
├── .env.example             # Example configuration, no secrets
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── turbo.json
```

## Placement and naming

- Routes only connect URLs/navigation to feature-owned screens. Next App Router and Expo Router group names in parentheses do not change public URLs. Each auth route has an explicit file; unsupported URLs remain unhandled.
- Within a feature, use `screens/` for page-level components, `components/` for feature UI, `api/` for platform transport, and `lib/` for feature-specific pure logic. Add directories only when they contain meaningful code. Shared UI goes in `components/`; no generic dumping ground.
- React components use PascalCase filenames, non-component TypeScript modules use kebab-case, test files use `.test.ts`, and both frontends use `@/` for application-source imports. Framework route names, filenames and public asset URLs follow framework conventions.
- The web browser cookie/CSRF transport stays separate from the native bearer transport. Next.js proxy policy stays in `server/auth/` and is not exported to browser packages. The native token storage remains memory-only pending a secure-storage implementation; no credentials go into preferences storage.
- Shared packages expose stable root entry points. Shared account/profile/session shapes are defined in the API client. Locale metadata and auth messages live separately. Avoid importing application code from a shared package.
- For Spring Boot, use lowercase Java package names, PascalCase classes, and domain modules under `com.senfonline`. Keep each module's externally accessible contracts at its root; implementation lives in `internal`. The existing package-private session/MFA/privileged-review implementation belongs together in `identity.internal.security`; splitting it further would require a deliberate internal authorization contract. Keep guardian pairing/consent requests in `identity.internal.guardian`. Tests retain corresponding Java packages. Do not expose internal classes merely to obtain a different directory tree.
- Flyway migrations stay under the canonical resources path. Never rename or edit applied versioned migrations for cosmetic reasons. The Maven wrapper, package manifests, lockfile, GitHub Actions path and root Compose entry point retain their established locations.
- As future functionality is built, add feature folders in the clients and genuine backend domain modules (teacher, catalog, scheduling, classroom, etc.) with explicit contracts. No speculative empty directories or payment implementation.

## Verification

Use the root workspace commands and Maven checks in [local development](../development/local-development.md). CI runs frozen-lockfile install, TypeScript, lint, tests, Next.js build, Expo export and PostgreSQL-backed Maven verify. This structural refactor does not authorize production release, account activation with minors, or payments.
