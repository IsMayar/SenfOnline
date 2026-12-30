# Phase 1 — Identity & Authentication

## M1.1 — Schema and account policy
- [x] Additive Flyway migration V002: six identity tables and constraints.
- [x] Account status, eligibility and role foundations; deny privileged self-registration.
- [x] Unit and PostgreSQL schema tests authored (verify CI before merge).
- [ ] PR CI / code review.

## M1.2 — Registration and email verification
- [x] Registration validation/normalization, Argon2id password hashing, transactional default role assignment.
- [x] Secure verification token generation, digesting, opt-in SMTP delivery, expiry/rate limits and single use.
- [x] Registration, resend and verification HTTP endpoints and negative tests authored.
- [x] M1.2 PR CI passed (run 52726267732).
- [ ] Review; SMTP credentials and protected staging delivery test.
- [ ] Durable encrypted email outbox, human-reviewed translations and trusted proxy/abuse protection before public use.

## M1.3 — Login, refresh, logout and reset
- [x] Web HttpOnly cookie/CSRF and native bearer transport backend implemented; UI integration pending.
- [x] JWT claims validation, rotating refresh token family, reuse detection, session revocation.
- [x] M1.3a HTTP integration tests authored.
- [x] M1.3a CI passed after CSRF denial status correction (run 52728376040).
- [ ] Code review; HTTPS cookie test on real browser and native SecureStore transport.
- [x] Password reset, generic responses, rate limits and session revocation implemented.
- [x] Authenticated password change and own-session list/revoke HTTP endpoints implemented.
- [x] M1.3b CI passed after explicit browser-cookie CSRF enforcement (run 52729724884); review pending.
- [ ] Security audit events, change notification and production email/abuse tests.

## M1.4 — Account, roles and guardian safety
- [x] M1.4a self-profile and preferences (language, time zone, theme) implemented.
- [x] DB-backed self-profile permission mapping, current-session/ownership checks and optimistic version.
- [x] M1.4a CI passed (run 52730072513).
- [x] M1.4b.1 staff MFA verification, encrypted factor schema, replay prevention and session factor binding.
- [x] Staff access disabled by default; existing ordinary sessions cannot authenticate newly privileged users.
- [x] Typed security audit events for staff verification, password changes/resets and own-session revocation.
- [x] M1.4b.1 CI passed (run 52731479024).
- [ ] Reviewed staff enrollment, recovery, key management and phishing-resistant MFA decision.
- [x] M1.4b.2 browser-only account controls: MFA step-up, database permission checks, target scope, version checks.
- [x] Suspend/reinstate and grant/remove four non-admin staff roles (pre-confirmed factor required).
- [x] Administrative session/token revocation and actor/subject security events.
- [x] M1.4b.2 CI passed (run 52732764660).
- [ ] Full domain authorization, teacher approval, guardian and privileged enrollment workflows.
- [ ] Review privileged workflows, staff enrollment/bootstrapping, audit export/retention, and production activation.
- [x] M1.4c.1 coarse self-declared age and fail-closed eligibility, pending guardian pairing, participant-only list/revoke.
- [x] Pairing digest, expiry, rotation, cancellation, single-use and credential-change invalidation.
- [x] M1.4c.1 CI passed (run 52734053048).
- [x] M1.4c.2 versioned synthetic acknowledgment, independent MFA-protected staging review/rejection, participant visibility and withdrawal.
- [x] M1.4c.2 CI passed (run 52735338062).
- [ ] Reviewed guardian identity/relationship and actual lawful consent evidence, age screening before child data collection, age correction and eligibility review, privacy requests and abuse prevention.
- [ ] Web and mobile auth screen integration, localization and physical-device QA.

Registration, session authentication and password-recovery features are disabled by default. Payments remain deferred.

## M1.5a — Web authentication UI
- [x] Responsive sign-in, registration, email verification, recovery and account screens.
- [x] Same-origin browser-only proxy with exact Origin, CSRF/cookie transport and route allowlist.
- [x] Draft four-locale copy and RTL, light/dark/system themes, approved logo, photo and licensed fonts.
- [x] Local TypeScript, lint, build and proxy policy tests.
- [ ] Production build CI, real browser visual and protected staging integration/SMTP tests.
- [ ] Planned Redux Toolkit/RTK Query, RHF/Zod dependencies when installation is available.
- [ ] Mobile authentication integration and approved public site/dashboards/classroom screens.

## M1.5b — Native authentication UI
- [x] Web authentication CI passed (run 52742831701).
- [x] Guest-first native navigation, registration, verification, recovery, profile and security screens.
- [x] HTTPS opt-in, memory-only native sessions, serialized rotation, no automatic mutation replay.
- [x] Shared draft four-language copy, light/dark/system themes and approved icon/symbol.
- [ ] SecureStore and native brand fonts (package mirror installation blocked).
- [ ] Physical-device and protected staging checks, translation/RTL/accessibility review.
- [ ] Public release blocked; no payments or minor onboarding enabled.
