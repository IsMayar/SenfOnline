# Repository structure and placement rules

SenfOnline uses a pnpm/Turborepo monorepo for two React clients and shared
TypeScript libraries, plus a Maven-managed Spring Boot modular monolith.
Organize by feature/domain first, with implementation layers inside each
domain. Keep runtime boundaries explicit and avoid empty placeholder modules.

```text
SenfOnline/
├── .github/workflows/       # Continuous integration
├── apps/
│   ├── web/                 # Next.js React public website and protected web app
│   │   ├── public/
│   │   │   ├── brand/      # Logos
│   │   │   ├── fonts/      # Licensed web fonts and license notices
│   │   │   └── images/education/
│   │   ├── src/
│   │   │   ├── app/        # Thin Next.js route files, layout and CSS entry
│   │   │   │   ├── (public)/
│   │   │   │   ├── (auth)/
│   │   │   │   ├── (account)/
│   │   │   │   ├── (admin)/
│   │   │   │   └── api/senf/[...path]/route.ts
│   │   │   ├── components/brand/
│   │   │   ├── features/
│   │   │   │   ├── account/
│   │   │   │   ├── auth/
│   │   │   │   ├── home/
│   │   │   │   ├── preferences/
│   │   │   │   ├── teacher-onboarding/
│   │   │   │   ├── teacher-administration/
│   │   │   │   ├── discovery/
│   │   │   │   └── course-management/
│   │   │   │       ├── api/
│   │   │   │       ├── components/
│   │   │   │       ├── hooks/
│   │   │   │       ├── lib/
│   │   │   │       └── screens/
│   │   │   ├── lib/api/    # Shared browser transport and error presentation
│   │   │   ├── server/
│   │   │   │   ├── api/    # Strict same-origin upstream proxy policy
│   │   │   │   └── config/ # Server-only course route gate
│   │   │   └── styles/     # Foundation and workspace styling
│   │   └── tests/unit/
│   └── mobile/              # Expo / React Native iOS and Android
│       ├── assets/brand/
│       └── src/
│           ├── app/         # Thin Expo Router routes and layout
│           │   ├── (public)/
│           │   ├── (auth)/
│           │   └── (account)/
│           ├── components/
│           │   ├── layout/
│           │   └── ui/
│           ├── features/
│           │   ├── account/
│           │   ├── auth/
│           │   ├── home/
│           │   ├── preferences/
│           │   └── teacher-onboarding/
│           └── lib/api/     # Singleton native client, platform error mapping
├── packages/
│   ├── api-client/          # Typed contracts, native transport and validation
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   ├── course/      # Course types and reusable form validation
│   │   │   ├── health/
│   │   │   ├── teacher/     # Teacher types and application validation
│   │   │   └── index.ts     # Stable package entry point
│   │   └── tests/unit/
│   ├── design-tokens/       # Shared semantic brand/theme/typography tokens
│   └── i18n/                # Locale metadata and translated feature messages
├── services/
│   └── api/                 # Spring Boot Java 21 backend
│       ├── src/main/java/com/senfonline/
│       │   ├── catalog/     # Public catalog contracts
│       │   │   └── internal/
│       │   │       ├── taxonomy/
│       │   │       ├── course/   # Coupled draft, review and publication logic
│       │   │       └── discovery/ # Protected discovery read model
│       │   ├── identity/    # Public identity/authorization contracts
│       │   │   └── internal/
│       │   │       ├── audit/
│       │   │       ├── guardian/
│       │   │       ├── profile/
│       │   │       ├── registration/
│       │   │       └── security/
│       │   ├── teacher/     # Teacher policies and access contract
│       │   │   └── internal/
│       │   │       ├── activation/
│       │   │       ├── application/
│       │   │       └── review/
│       │   └── platform/    # Health and cross-cutting HTTP security
│       ├── src/main/resources/db/migration/
│       └── src/test/java/   # Matching packages and cross-domain HTTP tests
├── docs/
│   ├── adr/
│   ├── api/
│   ├── architecture/
│   ├── development/
│   └── qa/
├── scripts/                 # Dependency-free repository checks
├── compose.yaml
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── turbo.json
```

## Placement and naming

- Routes connect URLs/navigation to feature-owned screens. Next App Router
  and Expo Router group names in parentheses do not change public URLs.
  Administrator web routes live separately in `(admin)/admin`, account
  routes in `(account)/account`. Keep framework-reserved names intact.
- Within a feature use `screens/` for page-level UI, `components/` for
  feature UI, `api/` for domain transport calls, `hooks/` for reusable
  React hooks, `lib/` for feature-specific pure helpers, `state/` for
  stores, and `providers/` for React providers. Only create needed folders.
  Cross-feature UI goes in shared `components/`; application-wide
  infrastructure in `lib/api/`. Auth-specific memory stays in auth.
- React components are PascalCase; page-level screens end in `Screen.tsx`.
  Non-component TypeScript modules and folder names use kebab-case,
  hooks use `use-*.ts`, unit tests use `tests/unit/*.test.ts`.
  Both frontends use `@/` for app-source imports.
- Browser cookie/CSRF transport is separate from native bearer transport.
  The Next.js proxy policy and server-only feature gates stay outside
  the client feature tree. Native token storage remains memory-only pending
  a vetted secure storage implementation.
- Shared packages expose stable root entry points. Keep validation and
  contracts used by both clients in their shared domain directories.
  Packages do not import client application internals. Shared API
  validation tests live in the package, proxy tests in the web app.
- Localized copy filenames follow feature names. Legitimate framework,
  migration and font-license filenames are not renamed for cosmetic reasons.
- Spring Boot uses lowercase Java packages, PascalCase classes and
  domain modules under `com.senfonline`. Externally accessible contracts
  are at the module root, implementations under `internal`, and packages
  reflect the subdomains. Catalog taxonomy and course workflow are separate.
  Draft and review classes remain together because their package-private
  transaction helpers are intentionally shared. The identity package's
  session, MFA and privileged review classes stay cohesive in
  `identity.internal.security`; moving them into separate packages would
  require a deliberate security boundary change. Teacher/course lifecycle
  HTTP tests use those package-private MFA fixtures and remain in that
  package, with a name reflecting their full scope.
- Never rename or edit applied versioned Flyway migrations for cosmetic
  purposes. Maven wrappers, dependency versions, package names, public
  routes and backend API contracts stay stable. No speculative empty
  directories or payment implementation.

## Verification

Run `pnpm structure:check` to verify tracked paths, feature-layer names,
screen/test naming, Java package-directory matching and absence of private
environment/build artifacts. GitHub Actions also runs this check before
the existing workspace typecheck, lint, tests, web build, native export
and PostgreSQL-backed Maven verification. This check does not replace the
Spring Modulith boundary test or the full application tests.

After route moves, web typecheck regenerates Next.js route declarations.
Stop the previous dev server before pulling; if stale generated files
remain, remove only the ignored `apps/web/.next` build directory and
restart. Do not delete .env files or PostgreSQL volumes.
See [local development](../development/local-development.md).
