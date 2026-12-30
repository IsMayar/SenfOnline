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
- [ ] M1.2 PR CI and review; SMTP credentials and protected staging delivery test.
- [ ] Durable encrypted email outbox, human-reviewed translations and trusted proxy/abuse protection before public use.

## M1.3 — Login, refresh, logout and reset
- [ ] Web HttpOnly cookie/CSRF and native bearer transport.
- [ ] JWT claims validation, rotating refresh token family, reuse detection, session revocation.
- [ ] Password reset, generic errors, rate limits and audit.

## M1.4 — Account, roles and guardian safety
- [ ] Self profile/preferences, session list/revoke, role/ownership gates, admin MFA.
- [ ] Reviewed guardian eligibility, privacy requests and abuse prevention.
- [ ] Web and mobile auth screen integration, localization and physical-device QA.

Registration and verification endpoints are disabled by default. Login, refresh and password reset are not implemented. Payments remain deferred.
