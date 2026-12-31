# M1.5a — Web account UI and same-origin authentication

Production buildable Next.js/React screens:
- /sign-in, /sign-up, /verify-email, /forgot-password, /verify-recovery-token, /reset-password
- /account: identity lookup, profile/preferences, session list/revocation, password change, logout
- /: interim guest landing route (not the approved complete public-site homepage)

Visual implementation uses approved logo and learner artwork, Manrope/Noto Sans Arabic
with bundled license notices, teal/navy tokens, responsive layout, English/Dari/Pashto/Arabic
draft copy and RTL direction, light/dark/system settings. Locale/theme only are persisted
locally; auth cookies, passwords and recovery tokens are never written to local storage.
Email used for resend is remembered in module memory only, so a reload may require input
again. Verification uses the complete opaque token, not a numeric OTP.

## Protected staging transport
Copy SENF_WEB_AUTH_ENABLED (default false), SENF_WEB_ORIGIN and SENF_API_ORIGIN into
apps/web/.env.local. Configure an exact trusted HTTPS browser origin matching the backend
SESSION_WEB_ORIGIN and a private Spring Boot endpoint. Backend feature flags and SMTP
must independently be configured; no deployment or real email testing here.

Next route /api/senf/[...path] forwards only allowlisted browser identity paths/methods
to the fixed configured API origin. No arbitrary paths, native bearer endpoints, admin
or guardian-review endpoints. All writes require exact incoming Origin, without using
forwarded host as trust. Cookie forwarding/response is limited to the three host-only
auth/CSRF cookies. Cookies must remain Secure, HttpOnly, path=/, SameSite=Strict; no Domain.
The proxy bounds JSON bodies, does not follow upstream redirects, returns no-store,
and keeps native bearer token JSON out of browser workflows. Browser writes carry a
fresh server CSRF header; Spring remains the actual authorization enforcement boundary.
Rate limiting sees the proxy source until a trusted-ingress architecture is reviewed.

Web account reads may refresh after a 401 only when Web Locks are available, with an
in-tab single-flight and cross-tab lock/recheck to avoid token-rotation reuse. Refresh
does not blindly retry writes. Unsupported browsers require sign-in again when access
expires. Account UI loads private data after successful backend session validation,
not merely presence of a local cookie. Failed logout is reported and not shown as success.

## QA
- Web typecheck, lint, production build and proxy-policy tests run locally.
- Browser visual and end-to-end smoke remains pending (browser binary/network startup
  unavailable in local executor). No screenshot or real authenticated session test claimed.
- Redux Toolkit/RTK Query, React Hook Form and Zod dependency install was blocked by the
  environment's offline package mirror. This slice uses React form/state and a typed
  fetch client without new dependencies; integrate planned libraries when installation
  is available. Draft translations need native-language review.
- Staff MFA enrollment, teacher application/approval, guardian review, adult/child
  age-appropriate enrollment, legal/privacy notices, mobile integration, and production
  session/recovery delivery testing remain pending. Never use actual child accounts in
  this staging UI. No payment/billing integrations or public launch.
