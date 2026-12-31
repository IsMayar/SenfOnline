# Native authentication — M1.5b
The iOS/Android Expo app starts in guest mode. Account routes support login, registration, token verification, password recovery, profile/preferences, password change and session revocation. No payment, enrollment, role grant or guardian approval UI is included.

Protected staging only: set `EXPO_PUBLIC_SENF_NATIVE_AUTH_ENABLED=true` and `EXPO_PUBLIC_SENF_API_ORIGIN` to the exact HTTPS API origin (no path, credentials or trailing slash). Build values are public; do not embed secrets. Expo web auth is disabled; use the Next.js web app. Backend flags, SMTP and protected staging must also be configured. Staff MFA login is not exposed in the native flow.

Native requests use bearer authorization and JSON token endpoints; no cookies, URL tokens or token logs. Access and refresh tokens live strictly in process memory. All session operations are serialized; safe GET requests may retry once following rotation, mutations are never replayed automatically. Refresh failure drops local credentials; failed logout retains credentials for an explicit retry. App restart requires login; a remote session may remain until expiry or account revocation. Storage dependency installation was blocked by package-mirror policy; do not use AsyncStorage, plaintext files or a browser fallback. SecureStore implementation and keychain/keystore behavior must be verified on devices before production.

Native UI uses approved colors, app icon and symbol, four draft-language copies, directional text/layout and light/dark/system themes. OS fonts are temporary until native Manrope/Noto Sans Arabic loading is available. UI preferences are in-memory unless saved to API profile; verify all translations and full RTL interactions on both platforms. Physical devices, real HTTPS, redirect behavior, SMTP, recovery, token rotation and accessibility are outstanding. No public release or real minor accounts are authorized.

Phase 2.7 adds opt-in synthetic teacher onboarding using existing native bearer
authentication and memory-only sessions. The additional public build flag
`EXPO_PUBLIC_SENF_NATIVE_TEACHER_ENABLED` defaults false; Expo web remains disabled.
No native admin operations are exposed. Real accounts remain denied by backend policy.
