# Phase 2 — Teacher management and approval

## 2.1 Foundation verification

- Run `./mvnw verify` from services/api with Java 21.
- With PostgreSQL and SENF_DB_SMOKE=true, run the same command against a disposable test database.
- Policy tests cover eligibility, applicant transitions, admin role, independent reviewer,
  fresh MFA and invalid review transitions.
- Schema tests cover draft defaults, uniqueness, required submission fields,
  self-review, mismatched applicant, unrestricted teaching languages, review
  uniqueness and absence of automatic teacher role assignment.
- Existing Spring Modulith boundary checks must pass.
- No new UI or endpoints are expected; V009 applies at backend startup.

## Pending

Private application APIs, admin review APIs, teacher activation, public profile,
web/mobile screens and production verification policy are subsequent increments.

## 2.2 Private application API

HTTP integration tests use synthetic eligible adult fixtures and real session login.
They cover draft lifecycle, ownership, stale writes, incomplete submission, duplicate
languages, terminal state, no role assignment, pending/minor/non-test account denial,
and separate web cookie/CSRF/Origin checks. Keep TEACHER_APPLICATIONS_ENABLED=false
outside isolated synthetic environments. No frontend or real onboarding in this step.

## 2.3 Admin review API

CI HTTP tests cover the MFA-bound administrator queue and detail, denied learners
and non-admin staff, synthetic-only discovery, self-review, draft exclusion,
CSRF/origin, consumed code rejection, stale versions, approval and rejection,
ineligible candidate denial, review records and role non-escalation.

## 2.4 Synthetic teacher activation and private profiles

Tests exercise approval without role grant, independent admin activation with
fresh MFA, stale versions, CSRF, session invalidation, private profile ownership,
role-alone denial, eligibility loss and revocation. Real activation/publication
and teaching capability remain blocked; profile reading is the sole new teacher
permission. V011 adds profile/review foreign keys, activation permission and audit
events. No frontend proxy/UI in this step.

## 2.5 Web teacher application

Unit tests cover opt-in proxy allowlist, admin/native denial, bounded draft size,
multilingual subject/language validation, duplicate labels, experience bounds and
submission completeness. Manual staging checks: sign in with synthetic eligible
adult fixtures, create/save/submit/withdraw, verify status and decision reason,
profile gating, stale edit recovery, narrow/mobile layouts, RTL and theme switching.
No real accounts, admin UI or payments.

## 2.6 — Protected web administrator UI
- With default flags, admin routes and proxy requests must return 404.
- On isolated synthetic HTTPS staging, sign in with a pre-enrolled administrator.
- Submit an eligible fictional teacher application; check the submitted queue.
- Approve with a fresh TOTP, verify the approved queue, then activate using a different fresh TOTP.
- Revoke with a fresh TOTP and valid reason; confirm private profile access disappears.
- Reject a second application and verify the rejected queue and applicant-visible reason.
- Check denied non-admin access, stale versions, reused codes and disabled activation.
- Check English, Dari, Pashto and Arabic, light/dark and narrow layouts.
- No real teacher onboarding, public profiles, payments or native admin portal.

## 2.7 — Native teacher onboarding
- Automated: independent feature gate, exact bearer routes, versioned payloads,
  safe error codes, no mutation replay, shared multilingual draft validation.
- Device QA (pending): verify disabled route on iOS, Android and Expo web;
  guest mode, eligible synthetic login, create/save/submit/withdraw, stale writes,
  reload and confirmation, decision/status, approved profile before/after activation,
  revocation after refresh, sign-out, denied ineligible/non-synthetic accounts.
- Check keyboard, accessibility, light/dark and RTL on both physical platforms.
- Draft changes are local until saved; leaving the route discards unsaved fields.
- No public teacher profiles, real onboarding, payments or native administration.

## 2.8 — Cross-platform teacher onboarding verification

### Automated regression gate
- A real Spring Boot/PostgreSQL HTTP test registers a unique synthetic learner,
  captures its verification email through a mocked mail sender, verifies it,
  and checks that pending eligibility cannot create a teacher application.
- The test grants only the isolated adult eligibility fixture via SQL; application
  creation, web draft update, native submission, administrator review, activation,
  and revocation all use HTTP. No direct inserts into application/profile tables.
- It verifies multilingual values and versions across both transports, stale-write
  denial, approval without a teacher role, private-only profile parity, both old
  access sessions invalidated at activation and revocation, refresh denial and
  final role removal.
- The Next.js route handler test exercises flag gating, exact HTTPS Origin,
  canonical queue parameters, bounded request bodies, cookie filtering,
  authorization-header stripping, CSRF forwarding, redirect rejection and no-store.
- Web and native clients clear application information when a profile read detects
  the session has been invalidated; web writes require reload after uncertain errors.

### Manual release gate (not yet executed)
Use a **disposable** PostgreSQL database and isolated HTTPS test origin. Do not reuse
production credentials, accounts, signing keys or MFA secrets. Use a pre-enrolled
synthetic administrator and synthetic eligible adult fixture; the public registration
flow cannot grant that eligibility. Enable only the relevant backend, web and native
flags documented in .env.example. Keep real teaching and payment integrations off.

| Check | Web | iOS | Android |
| --- | --- | --- | --- |
| Guest mode; sign-up, email verification, sign-in | Pending | Pending | Pending |
| Create, save and reload multilingual draft | Pending | Pending | Pending |
| Submit; stale version conflict and withdrawal | Pending | Pending | Pending |
| Review and fresh-MFA approval/activation/revocation | Pending | N/A (web admin only) | N/A (web admin only) |
| Read decision and private profile; re-login after role changes | Pending | Pending | Pending |
| Reject/deny minor, pending, non-synthetic and non-admin accounts | Pending | Pending | Pending |
| Four locales, RTL, dark/light mode, small screens, keyboard/accessibility | Pending | Pending | Pending |

Record OS/browser version, commit SHA, test fixture identifier (not credentials),
expected/actual behavior and pass/fail for each check. Do not treat successful
CI builds or simulated HTTP transports as a physical-device or browser pass.
