# ADR 0003 — Identity schema and fail-closed policy

Status: Implementation proposed in M1.1.

The identity module owns users, roles, role permissions, opaque refresh-token session families, email-verification/password-reset token metadata, and guardian relationships. UUIDs are server-generated. V002 is additive and leaves the health-only security configuration unchanged.

- Public registration will assign STUDENT only, with PENDING_VERIFICATION and PENDING eligibility. Approved teacher and guardian flows are separate. No seeded admin.
- Canonicalize emails at the application boundary and enforce uniqueness on the canonical value. Email normalization and international-address support need explicit validation in the registration slice.
- Only an active, verified account may authenticate. Learning eligibility does not imply an entitlement. Publishing/teaching further requires approved teacher status and scoped authorization.
- Token columns store digests of cryptographically random high-entropy opaque tokens, never plaintext. Future command services must enforce expiry, single use and atomic rotation, including family revocation on reuse. DB constraints do not implement those workflows.
- Guardian verification requires human-reviewed policy and proof. The existence of a link confers no learning or communication privileges by itself.
- No public auth endpoints until validation, password hashing, transactional registration, delivery, rate limits and HTTP security tests exist.

Reference: approved database and API design companions; OWASP Email Validation and Verification Cheat Sheet (https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html).
