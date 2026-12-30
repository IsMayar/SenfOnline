# M1.4c.1 — Guardian pairing and student-safety foundation

**Synthetic staging only; disabled by default.** GUARDIAN_SAFETY_ENABLED=true requires
SESSION_AUTH_ENABLED=true. The existing registration flow is not age-screened and must
not be enabled for real child accounts. Pairing is not proof of parental identity, custody,
age, legal authority, or consent. No production child onboarding or guardian approval
route exists.

## Age and eligibility
- V007 adds a coarse self-declared age band to users: UNKNOWN (default), UNDER_13,
  AGE_13_17, AGE_18_PLUS. No date of birth, government identity or evidence is collected.
- An authenticated user with UNKNOWN age and PENDING eligibility may declare once.
  Re-submitting the same band is idempotent; changing it requires a reviewed workflow.
  Minors become GUARDIAN_REQUIRED. Self-declared adults remain PENDING. Nobody becomes
  ELIGIBLE through this API. Restricted and already reviewed accounts cannot change their
  eligibility through age declaration.
- These bands reflect a conservative engineering model, not jurisdiction-specific
  legal age decisions. Age assurance, age-appropriate enrollment, parental notice,
  consent verification, evidence retention, privacy/access rights, and legal review
  are mandatory before actual use. For example, US COPPA generally requires verifiable
  parental consent before collecting covered children's personal data; EU GDPR Article 8
  has separate age/consent conditions for certain services. See references below.
- Future learning, communication, recording, discovery and payment domains must check
  reviewed account eligibility, age/guardian/consent restrictions and resource ownership;
  no such domain access exists in this milestone.

## API routes

Native uses Authorization: Bearer. Browser equivalents use `/api/v1/auth/web/me`
and require the secure access cookie and CSRF/Origin checks for mutations.

| Method | Native path | Result |
| --- | --- | --- |
| GET | /api/v1/me/safety | own age band, eligibility, version |
| PUT | /api/v1/me/age-band | declare age; 200 |
| POST | /api/v1/me/guardian-pairing | create opaque one-time pairing code; 201 |
| DELETE | /api/v1/me/guardian-pairing | invalidate own outstanding pairing code; 204 |
| POST | /api/v1/me/guardian-claims | claim with pairing token; pending link, 201 |
| GET | /api/v1/me/guardian-links | newest 100 own participant links |
| DELETE | /api/v1/me/guardian-links/{id} | revoke participating relationship; 204 |

Age declaration JSON: `{"ageBand":"AGE_13_17"}`. An active verified student in
GUARDIAN_REQUIRED with a minor band can generate a 256-bit random pairing token, stored
only as SHA-256 digest. It expires after 15 minutes, is one-time use, and a newer token
invalidates the previous one. Student can cancel. Password reset/change or administrator
account changes invalidate outstanding codes. Never put a token into a URL, logs, analytics
or notifications. Only synthetic participants should share codes manually in staging.

Claim JSON: `{"token":"<opaque token>"}`. The claiming account must be active, verified,
self-declared adult, not restricted, and distinct from the student. Claim requires the
student to still be guardian-required, active and verified. Deterministic participant row
locks protect one-time consumption. An existing relationship, including revoked/rejected,
cannot be reopened automatically. Invalid, expired, superseded, cancelled, or ineligible
claims return generic 400. New links are PENDING. No GUARDIAN role is granted, no student
data is exposed, and no learning eligibility or parental consent is established.

Only participants can list or revoke their links. DTO contains opaque link ID,
direction (AS_STUDENT or AS_GUARDIAN), status and timestamps; no other party's account
ID, contact information, age, names or class data. Pending revocation changes link state,
records actor/time, invalidates outstanding codes. Withdrawal of a previously verified
link also conservatively restricts student eligibility, revokes student sessions, and never
restores access automatically. Stronger RESTRICTED state is preserved. No endpoint exposes
approval or consent verification. The verified-link test uses synthetic legacy fixture only.

Creation: 3/account and 30/source per ten-minute window; claiming: 8/account and 30/source.
Malformed requests 400, invalid session 401, ineligible pairing generation 403, unknown/
non-owned link 404, disallowed age changes or link transitions 409, throttled 429.
Responses no-store. Typed audit events track age declaration, pending link request and
revocation with acting user ID. Revocation also persists participant ID and timestamp on
link. No raw pairing code or minor profile details in events.

## Release blockers
Guardian relationship and identity verification, verifiable consent record and independent
approval, review/appeal and age correction, protected under-13 onboarding before collection,
age assurance and region policy, moderation/communication controls, data retention and
deletion, independent security/privacy review, UI and end-to-end safety tests. Do not enable
this feature or real child registration publicly before these are resolved.

References:
- FTC COPPA FAQ: https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
- GDPR Article 8: https://eur-lex.europa.eu/eli/reg/2016/679/oj
