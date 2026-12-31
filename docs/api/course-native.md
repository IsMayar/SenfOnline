# Native course management (Phase 3.5)

Native screens use the existing owner bearer endpoints in [course drafts](course-drafts.md),
[course review](course-review.md), and [catalog](catalog.md). No backend routes,
schema or administrator permissions are added.

Set the following in `apps/mobile/.env.local` exclusively for synthetic staging:

```dotenv
EXPO_PUBLIC_SENF_API_ORIGIN=https://staging-api.example.invalid
EXPO_PUBLIC_SENF_NATIVE_AUTH_ENABLED=true
EXPO_PUBLIC_SENF_NATIVE_TEACHER_ENABLED=true
EXPO_PUBLIC_SENF_NATIVE_COURSES_ENABLED=true
```

Replace the placeholder with the exact trusted HTTPS origin reachable by the device.
The mobile client requires all three flags (default disabled), rejects HTTP,
and disables native bearer auth on Expo web. Never put secrets in Expo public variables.
Enable the existing corresponding backend flags only in a synthetic environment.
The server revalidates eligibility, teacher permission, ownership and versions.
Tokens remain memory-only; no offline course cache or payment is introduced.

Account → My courses uses a server-authorized list. The editor validates active
taxonomy, shared course fields and versions. Drafts can be discarded, submitted
and edited; correction requests enable edits and resubmission. Other states are
read-only, with review history. Uncertain mutations require reloading rather than
automatic replay. Review/approval remains in the web administrator workspace.
No production/public activation, pricing, recording or scheduling is enabled.
