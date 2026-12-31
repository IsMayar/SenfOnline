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
