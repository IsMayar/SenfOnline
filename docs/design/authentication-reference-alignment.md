# Authentication reference alignment

Reference: the approved four authentication overview sheets (desktop and mobile, dark and light; 15 states). The shared authentication shell uses the 1440×900 and 390×900 logical reference canvases, original learner and teacher imagery, teal/navy palette, Manrope/Noto Sans Arabic, compact registration role selection, responsive header, footer and teacher application progress. Language and theme preferences remain available through the language control.

## Review routes
In development only, use /auth-design-preview/{screen} with:
- sign-in, student-registration, teacher-registration, verify-email, forgot-password, recovery-code, reset-password, guardian
- profile, background, review, pending, changes, approved, rejected

The preview routes are illustrative and make no registration or teacher mutations; production has no preview routes. Visual capture compares actual browser screenshots with all 60 reference variants; it checks headings and overflow, not an exact pixel-difference threshold. Mobile here means responsive web, not the native app.

## Intentional functional differences
- Real verification and recovery use the existing full opaque token (not a proposed six-digit code); six boxes are visual-only in the development preview. Final password reset still requires successful token verification.
- Registration selection changes the interface and navigation intent, not permissions. All registered accounts still use the backend's conservative eligibility policy. Student minor age selection routes away before submission; guardian registration is not yet available on the web, and no guardian authority is granted. The terms checkbox is client-side only; formal legal consent records and public policy review remain pending.
- The three-step teacher wizard saves the actual versioned draft, validates fields before review, confirms before submission, and retains explicit withdrawal and reload. Actual fields are the existing professional headline, subjects, languages, biography, experience and qualifications. Display name comes from account. Photo/document upload, teaching-format selection, changes-requested status, and real teacher dashboard availability shown in the mockups are not implemented by this change. Unsupported controls/states appear only in preview. Approval remains separate from activation and publication; no roles or eligibility are changed.
- Authentication, CSRF, recovery, rate limits, role checks and teacher feature flags remain unchanged. Payment integration is postponed.
