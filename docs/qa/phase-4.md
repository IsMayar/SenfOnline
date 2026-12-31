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
