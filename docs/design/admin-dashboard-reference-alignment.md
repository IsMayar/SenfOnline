# Admin dashboard reference alignment

- Input: 40 approved screens, 160 PNG variants (desktop/mobile × light/dark).
- Preview: `/admin-design-preview/<screen>`, development only; fixtures contain illustrative records and make no API requests. The sign-in and MFA previews are not real authentication.
- Production: gated `/admin`, `/admin/sign-in`, teacher review queue/detail and course review queue/detail use the shared admin console. Existing API role verification, MFA-required review decisions, optimistic version checks, and feature flags are preserved.
- Sign-in UI has two steps, with both credentials and authenticator code submitted together to the existing API; no independent backend password-verification step is introduced.
- Pending: analytics, account restrictions, category administration, booking/session/recording moderation, role management, support, safety, audit-log and notification APIs. Payment configuration remains postponed; financial figures appear in fixtures only.
- New reference copy is English; existing internationalized production form copy remains. Translations and final visual comparison remain review tasks.
- Capture: `node scripts/capture-admin-design.mjs` with web dev server and Chrome; workflow runs four independent device/theme variants, validates heading/theme and horizontal overflow and uploads screenshots for comparison (not a pixel-diff assertion).
