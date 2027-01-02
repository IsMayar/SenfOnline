# Phase 4 — Course and teacher discovery

## 4.1 — Backend read model

- Default-disabled authenticated discovery routes, native bearer and web
  cookie transport, no-store, no mutation, no anonymous/public access.
- Synthetic adult eligible viewer only; unknown age, restricted and real
  accounts denied. All eligibility and teacher publication conditions are
  evaluated against current persisted data, not role claims alone.
- Lifecycle HTTP integration tests exercise staged publication; filters,
  localized taxonomy, teacher detail, language Unicode, literal wildcard
  search, invalid input, drafts/rejections, restriction and inactive taxonomy.
- No public activation, minors, enrollment, scheduling, payment, or UI.
- Next: protected web discovery integration, then mobile discovery.

## 4.2 — Web discovery

- Configure `DISCOVERY_ENABLED=true` in the backend process (all Phase 3
  prerequisites), and `SENF_WEB_DISCOVERY_ENABLED=true` alongside existing
  web auth and trusted HTTPS origin in `apps/web/.env.local`. Restart both.
- From home/account, open Explore Courses, Find Teachers and Subject
  Categories. With an eligible synthetic adult test account, publish a
  synthetic course through the existing admin flow, then confirm the
  catalogue shows it and the teacher. Verify detail navigation, teacher
  course filtering, search, category/subject, private/group, Unicode teaching
  language, sort, pagination and no-result states.
- Change UI language/theme; check responsive layout, keyboard navigation,
  RTL text, back/forward query preservation, error and retry states.
- Disabled feature, unauthenticated access, restricted accounts, malformed
  IDs and unpublished/revoked entries must not expose data. No booking or
  public guest access. Direct routes redirect unauthed users to sign-in.
- Automated tests cover proxy opt-in, strict GET allowlist, canonical filter
  validation, cookie-only forwarding, no-store and invalid inputs.
- Manual browser/real-backend verification remains a release gate.
