# M1.4a — Self profile and permission foundation

Requires session authentication. Native clients use Authorization: Bearer; web clients
use the secure access cookie, with the configured HTTPS Origin and masked CSRF header
for mutations. No user ID in request paths or editable payload is trusted.

| Method | Native route | Result |
| --- | --- | --- |
| GET | /api/v1/me/profile | 200 own profile |
| PUT | /api/v1/me/profile | 200 updated own profile |
| GET | /api/v1/me/permissions | 200 effective implemented account permissions |

Web clients use corresponding paths under /api/v1/auth/web/me.

## Profile contract

Response fields: id, displayName, locale, timeZone, theme, version.
PUT replaces editable preferences; submit the current version obtained from GET.

Example:
```json
{
  "displayName": "Example Learner",
  "locale": "fa-AF",
  "timeZone": "Asia/Kabul",
  "theme": "SYSTEM",
  "version": 0
}
```

- Display name: nonblank, trimmed, maximum 120 characters, no ISO control characters.
- UI locales: en (English), fa-AF (Dari), ps-AF (Pashto), ar (Arabic). These preferences
  do not limit teaching or course languages.
- Time zones: Java IANA zone IDs or UTC; store the identifier, not a fixed offset.
- Theme: SYSTEM, LIGHT, DARK. Defaults to SYSTEM.
- Version: nonnegative; concurrent changes cause 409 STALE_PROFILE. Reload and retry
  after user review. Invalid values produce 400; unauthenticated/revoked accounts 401;
  missing permissions 403. Responses are no-store.

## Authorization

V004 adds a constrained theme preference and seeds only profile:read and profile:write
for existing recognized roles. These permissions are evaluated using the current database
role assignments and mappings, not stale role claims or client-provided values.
The update locks the active account and rechecks the current session and permissions
before changing only profile fields. Future role mutation services must use the same
user-row lock ordering. Profile read and write do not establish eligibility to learn,
teach, receive payments, act as a guardian or administer other accounts.

GET permissions returns only capabilities currently implemented by this module.
An active user with no mapped role returns an empty array and cannot read/update the new
profile endpoint. Existing minimal /me and session controls remain available to authenticated
users; this prevents a role removal from trapping the user in a session.

No role-change API, teacher approval bypass, or privileged admin route is introduced.
Admin MFA, reviewed guardian eligibility, verified relationships, account suspension
workflow, audit log, profile images, frontend UI localization and permission-policy
implementation for future modules remain pending. Do not public-launch until safety and
production security reviews pass. No payment integration.
