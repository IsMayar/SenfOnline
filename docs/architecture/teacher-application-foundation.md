# Phase 2.1 — Teacher application foundation

The teacher module begins with Flyway migration V009 and a pure domain policy.
This increment is intentionally not an operational teacher registration feature.
It introduces no HTTP endpoints, UI, permission grants, profile publication,
document uploads, or production teacher activation.

## Data model

| Table | Purpose |
| --- | --- |
| teacher_applications | One private application per account, draft fields, status, timestamps and optimistic version |
| teacher_application_subjects | Nonblank subject labels, unique per application ignoring case |
| teacher_application_languages | Nonblank language labels without restricting course languages to UI languages |
| teacher_application_reviews | Decision, generic reason code, reviewer identity and submitted revision |

There are no identity document files, document numbers, or external verification URLs.
Approval is a private application review outcome, not a TEACHER role or an entitlement.
The four approved UI languages remain unchanged.

## Workflow

- Applicant: DRAFT → SUBMITTED; DRAFT or SUBMITTED → WITHDRAWN.
- Independent ADMIN: SUBMITTED → APPROVED or REJECTED, with fresh MFA.
- Terminal states cannot be reopened in this increment. Reapplication and versioned
  historical evidence require a later explicit design.
- Candidate policy requires an active, email-verified, eligible, self-declared adult
  account. A self-declared age is not proof of identity or adulthood.

The schema constrains state fields, required text at submission, applicant ownership
relationships and duplicate/self-review records. It does not independently
enforce administrator roles, fresh MFA, status transitions, subject/language
completeness or review/application synchronization; future transactional services
must enforce them. No operational access to these records is exposed.

## Next increments

1. Implement private draft and submission services with applicant ownership,
   validation, rate limiting, synthetic-only feature gating and locking.
2. Build admin-only review queue and decision services with server-side permission
   checks, fresh MFA, audit records, independent review and atomic state transitions.
3. Determine verified adult/qualification evidence, safe retention and deletion
   policies before collecting actual sensitive documents; implement separately.
4. Add reviewed teacher activation and separate public profile publication, then web
   and mobile application/review screens in the approved UI system.
5. Run end-to-end negative authorization and localization tests before exposure.

Payment integration remains postponed. Real teacher onboarding and minor access
remain unavailable.
