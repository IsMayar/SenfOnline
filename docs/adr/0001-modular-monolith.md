# ADR 0001 — Modular monolith

Status: Accepted planning baseline.

Spring Boot owns business rules and PostgreSQL transactions. Modules expose narrow application interfaces; media and storage services are adapters, not authority for access. Next.js and Expo consume the versioned API. Payment, billing, payouts, certificates and prerecorded course uploads are out of current scope. Public launch is blocked until deferred commercial and safety gates are resolved.
