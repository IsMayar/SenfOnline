# Local development

## Requirements
- Git, Node 24 (or supported Node 22.13+), pnpm 11.25.0
- Java 21; the repository includes Maven Wrapper
- Docker with Compose for PostgreSQL
- Xcode on macOS for iOS; Android SDK/Android Studio for native Android builds

## Setup from the repository root (bash)

```sh
git switch main
git pull --ff-only origin main
pnpm install --frozen-lockfile
cp .env.example .env
```

Configure the local PostgreSQL password and the same value in DB_PASSWORD. Do not commit .env or real keys. The authentication flags are intentionally false until protected HTTPS/SMTP staging is configured. The web app uses its own .env.local for server proxy configuration; Expo uses its own .env.local for public native API configuration (never secrets).

```sh
docker compose up -d postgres
set -a; source .env; set +a
cd services/api
./mvnw spring-boot:run
```

In separate terminals from the repository root:

```sh
pnpm --filter @senfonline/web dev
pnpm --filter @senfonline/mobile dev
```

Confirm the API health endpoint at http://localhost:8080/api/v1/health and open the frontend URLs printed by their dev servers. Use synthetic data only.

## Verification

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm --filter @senfonline/web build
pnpm --filter @senfonline/mobile build
```

Run backend verification using local database settings and the Maven wrapper. For the full PostgreSQL integration suite set SENF_DB_SMOKE=true and export the local DB credentials:

```sh
set -a; source .env; set +a
export SENF_DB_SMOKE=true
cd services/api
./mvnw clean verify
```

Expo export checks bundling, not actual native device execution. Refer to the QA gates for unresolved production requirements.
