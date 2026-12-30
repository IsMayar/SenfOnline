# M1.4b.2 — Administrator account controls

**Protected staging only, disabled by default.** ADMIN_ACCOUNTS_ENABLED=true requires
SESSION_AUTH_ENABLED=true and STAFF_MFA_ENABLED=true. Inconsistent flags fail startup.
Reviewed staff enrollment and recovery, production key management, privileged-workflow
approval processes, and audit export remain required before public use.

## Routes (browser only)

All paths are under `/api/v1/auth/web/admin/accounts/{targetUuid}`.

| Method | Path suffix | Permission |
| --- | --- | --- |
| GET | (none) | account:read |
| POST | /suspend | account:suspend |
| POST | /reinstate | account:reinstate |
| POST | /grant-role | staff:grant |
| POST | /remove-role | staff:remove |

V006 grants these mappings only to ADMIN. Each request independently revalidates the active
actor, verified email, active factor-bound session, current ADMIN assignment, current
permission and target scope in PostgreSQL. Browser access cookie is required; native bearer
tokens are not accepted on these routes. Mutations require the configured HTTPS Origin
and masked CSRF header, plus a fresh six-digit authenticator code (not the login code).
Beyond the login rate limit, admin mutation attempts are limited per source (30/10 minutes)
and actor (12/10 minutes). No action may target the acting admin or any account holding ADMIN.

GET returns minimal target state (id, status, emailVerified, eligibilityState, version, roles).
No email, password hash, factor, token or contact information is returned. This is not a
general account search/listing endpoint.

Mutation example:
```json
{"version":0,"mfaCode":"<fresh code>","reason":"ACCOUNT_SECURITY"}
```

For role mutations, omit reason and send role instead. Allowed staff roles: TEACHER_REVIEWER,
MODERATOR, SUPPORT, AUDITOR. ADMIN, TEACHER, GUARDIAN and STUDENT assignments are explicitly
outside this API. Staff grants require an active verified target with an already confirmed,
unrevoked MFA factor. This is tested using synthetic fixtures; no real factor provisioning
or staff bootstrap is exposed here. Removing the final staff role revokes its factor.

Suspend accepts POLICY_VIOLATION, ACCOUNT_SECURITY or USER_REQUEST; only active accounts
can be suspended. Reinstatement requires REVIEW_COMPLETED and a suspended, verified
account. Suspension revokes any active staff authenticator, so reinstatement does not
re-enable staff MFA. Neither operation changes learning eligibility, grants teacher approval,
or verifies guardians. All successful mutations increment the user's version and invalidate
outstanding verification/reset tokens and all active session families. Reinstatement never
resurrects revoked credentials. Users must sign in again.

The account version from GET must match; stale requests return 409. Locks are acquired
in deterministic user-ID order, with permission and session rechecks under the lock.
A fresh MFA step is consumed even if the target is stale or cannot be modified. A successful
response contains the updated target state (200). Missing/invalid input: 400; unauthenticated:
401; missing permission, protected target, CSRF or MFA: 403; absent account: 404; conflict:
409; throttled: 429. No-store on application responses.

## Audit
V006 adds actor ID, affected role or structured reason to typed account events. Successful
suspension/reinstatement and staff role grant/removal write the actor/subject event in the
same transaction as the status/role/credential change. Failed admin-action event coverage,
dual-control for sensitive staffing, protected account bootstrap and recovery, independent
audit export/retention, abuse monitoring, UI and end-to-end staging checks remain pending.

Reference: OWASP Authorization Cheat Sheet,
https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html

Payment/billing not included.
