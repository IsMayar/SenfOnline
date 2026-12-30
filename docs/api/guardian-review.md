# M1.4c.2 — Versioned guardian consent-review foundation

**Synthetic testing only.** GUARDIAN_REVIEW_ENABLED=false by default. It requires
GUARDIAN_SAFETY_ENABLED, ADMIN_ACCOUNTS_ENABLED, STAFF_MFA_ENABLED and SESSION_AUTH_ENABLED.
This milestone does not approve real guardian relationships, verify identity/authority,
authorize processing children's data, or establish legally valid parental consent.
Do not expose this workflow to actual families before reviewed compliance and safety design.

V008 adds versioned policy and acknowledgment/review records. The only accepted version
is SENF-GUARDIAN-REQUEST-STAGING-V1, explicitly marked staging-only in the database.
No personal evidence, government ID, contact data, date of birth, or legal-consent text
is collected here. The acknowledgment requests synthetic staff review, not legal consent.
Each pair/policy version has at most one record; future production policies require a
reviewed, explicit version and actual evidence/authority verification.

## Participant routes

Under /api/v1/me/guardian-links/{linkId}/review (native bearer) or corresponding
/auth/web/me path (browser cookie, Origin/CSRF for POST):

- GET: 200 existing review record, only for participants; 404 otherwise.
- POST: 201 request record. Only the active verified prospective guardian in the pending
  link can request review, with current self-declared adult band and eligible-to-request
  status; student must still be active, verified, a declared minor and guardian-required.
  No roles or eligibility granted.
- Body: {"policyVersion":"SENF-GUARDIAN-REQUEST-STAGING-V1","acknowledged":true}.
  Any other policy or false acknowledgment is 400.
- Duplicate request 409; no silent policy re-acknowledgment. No raw evidence or other
  participant identity in responses. Request limit 5/account and 30/source per 10 minutes.
- Withdraw via existing DELETE /me/guardian-links/{linkId}; both participants can revoke.
  This atomically marks pending/reviewed-staging records WITHDRAWN and records actor/time;
  review history remains intact. Rejected reviews already carry no grant.

## Administrator review

Browser-only routes /api/v1/auth/web/admin/guardian-reviews/{reviewId}:
GET minimal review record; POST /decision to record a decision.

Only current ADMIN with guardian:review mapped permission, active verified account, active
factor-bound session, and no participant conflict. Mutation requires a fresh MFA code,
configured HTTPS Origin and CSRF. Participant/actor locks acquired in deterministic order.
Use current review version from GET. Stale/missing/withdrawn or decided reviews cannot be
approved; a consumed MFA code cannot be reused.

Body: {"version":0,"mfaCode":"<fresh code>","decision":"REVIEWED_STAGING","reason":"STAGING_REVIEW_COMPLETE"}.
Only two outcomes allowed:
- REVIEWED_STAGING: confirms the synthetic review procedure, NOT the guardian's legal
  identity or authority; guardian link stays PENDING and student GUARDIAN_REQUIRED.
- REJECTED: reason RELATIONSHIP_UNCONFIRMED or INELIGIBLE; link becomes REJECTED and
  outstanding student's pairing codes are invalidated. No reopening through pairing.

The record itself retains reviewer ID, time, reason, version and any later withdrawal.
Typed audit events record acting user. No actual approval, VERIFIED link, GUARDIAN role
assignment, learning eligibility or access to student classes is granted. No privileged
search or evidence upload endpoint. Review rate limit 12/actor and 30/source per 10 minutes.

## Release blockers
Actual verifiable parental consent requirements and review evidence; age correction and
jurisdiction eligibility decisions; under-13 pre-collection enrollment gate; participant
appeal and safe handoff; consent-policy localization and approved legal copy, retention/
deletion, guardianship/identity assurance, privacy requests, age-appropriate messaging,
teacher interaction and recording controls. Future domains must independently check
reviewed eligibility, verified guardian authority, current consent scope and access
entitlement. No classroom or messaging endpoints currently exist to enforce those
restrictions. Staff bootstrap/enrollment/recovery and production security review also pending.

Reference: docs/api/guardian-safety.md and the official legal resources linked there.
No commerce changes.
