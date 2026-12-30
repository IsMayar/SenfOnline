# M1.2 — Registration and email verification contract

Default OFF. Enable for protected development/staging only after configuring a reviewed SMTP sender and network boundary. The service deliberately does not deploy or send real emails in CI; tests use a mock sender.

| Route | Body | Response |
|---|---|---|
| POST /api/v1/auth/register | email, password, displayName, locale?, timeZone? | 202 generic, even for existing accounts |
| POST /api/v1/auth/resend-verification | email | 202 generic |
| POST /api/v1/auth/verify-email | token | 200 VERIFIED, or generic 400 invalid/expired/used |

Registration requires 15–128 character passwords, Unicode display names, a supported UI locale and IANA time zone. For now ASCII mailbox local parts and IDN domains are supported; case-insensitive canonical identity is the platform convention. New accounts receive STUDENT only, PENDING_VERIFICATION and PENDING eligibility. Teacher applicants register normally; M2 approval grants teacher capabilities. A verified address does not grant teaching or learning entitlement.

Argon2id uses 19 MiB, 2 iterations, 1 lane. Benchmark before production. Verification uses a random 32-byte opaque token, SHA-256 digest at rest, 30-minute expiry, transactional consume, supersession on resend and no login session. Generic 202 replaces the planning document's 201/account identifier to reduce account enumeration. Asynchronous bounded memory-queue delivery reduces timing differences; no claim of perfect indistinguishability. A process failure can lose queued email; user may resend. Durable encrypted outbox and notification localization remain subsequent milestones.

Enable with REGISTRATION_ENABLED=true, REGISTRATION_FROM_EMAIL and configured Spring Mail environment. SMTP STARTTLS required and finite network timeouts. Do not expose raw tokens in logs, URL query strings or responses. Default deny continues for all other routes. No cookie-authenticated endpoints exist yet.

Source rate limits: registration/resend 20 attempts per 10 minutes, verification 30; combined verification emails per normalized address 3 per hour. Persisted atomic fixed windows use hashed subject keys; delayed cleanup removes old windows. Transport remote address is used rather than spoofable forwarding headers. Before public use, configure trusted reverse proxy identity and platform-wide abuse protection; review policy and privacy retention. The approved public-launch gate remains in place.

References: OWASP Password Storage and Email Validation and Verification Cheat Sheets.
