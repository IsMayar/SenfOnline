# Live classroom reference alignment

The supplied SenfOnline Live Classroom UI/UX package contains 41 screen states, each in desktop/mobile and dark/light variants (164 screenshots). This implementation recreates the layouts with reusable React components and scoped responsive CSS. The four illustrative participant portraits are extracted from the approved reference artwork only.

## Review

Run the web dev server and open `/classroom-design-preview/teacher-group-lobby`. All 41 slugs are defined in `apps/web/src/features/classroom/lib/classroom-design.ts`. Switch theme using the existing platform preference or browser color scheme. The browser capture workflow produces all 164 screenshots and overflow metrics.

## Scope

This is a development-only, English-language visual implementation, not a production classroom. No device access, calls, screen sharing, recording, message delivery, admission, reports, or replay publication occur. UI interactions are local simulations or preview navigation; production authorization and all-participant recording consent must be enforced on the server before activation. No new payment work. Native React Native screen implementation, media provider integration, RTL/localization, retention, safeguarding, accessible real-time behavior and device testing remain pending.

## Validation

Run `pnpm --filter @senfonline/web typecheck` and `pnpm --filter @senfonline/web test`. Use the Classroom design visual capture workflow to inspect screenshots. The visual capture verifies route readiness and horizontal overflow; it does not assert pixel equality.

### System-theme and viewport regression correction

The classroom resolves dark palettes for both explicit DARK and SYSTEM with a dark system preference, matching the shared foreground and logo rules. Live classroom controls remain in the viewport at shorter desktop and mobile heights; panel content can scroll independently. Portrait assets exclude the reference UI's baked-in microphone indicators so the live controls draw them only once. Visual CI checks reference captures plus SYSTEM theme, compact desktop/mobile dimensions, readable foreground/surface pairing, logo visibility and toolbar bounds.
