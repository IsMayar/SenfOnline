# Native authentication reference alignment — first increment

Source: approved SenfOnline_Native_Mobile_UI_UX.zip (December 30, 2026), iOS and Android light/dark, native authentication screens 018, 021–026. This increment restyles the six existing native routes, not the responsive Next.js web screens.

- Sign in: native back header, centered theme-specific approved logo, password visibility, inline recovery and account-creation links.
- Registration: matching native header, input styling, password visibility and confirmation. The existing account registration contract is unchanged. Separate role/age/country/guardian screens will require the corresponding product and backend eligibility flow.
- Verify email and password recovery: keep the implemented 43-character token, rather than substituting the mockup's six-digit OTP. Show the remembered address masked when available. Recovery validation still precedes password reset.
- Forgot and reset password: separate routes with their existing validation, rate/error responses and native-only API feature gates.
- Uses shared light/dark semantic tokens; device status bar and safe areas are platform-controlled. System font is used until native Manrope/Noto assets are integrated.
- Protected testing warning is retained on actual account screens.

## Manual visual review

From `apps/mobile` run `pnpm.cmd exec expo start --web` or use the Expo native development build. In development only, open `/native-auth-preview/<screen>?theme=light` or `?theme=dark` where screen is one of:

- sign-in
- sign-up
- verify-email
- forgot-password
- verify-recovery-token
- reset-password

Preview submissions never invoke the account API. Actual account actions remain disabled on web and require the configured HTTPS native API and feature flag.

Review the two themes at 390-point iOS and Android viewport widths and on actual supported devices; the browser preview cannot validate native status bar, keyboard or platform font rendering. This is not yet a pixel-diff certification. Discovery, role-specific onboarding, dashboard and classroom native screens are separate increments.
