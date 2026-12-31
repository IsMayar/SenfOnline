# Phase 3 — Course management QA

## 3.1 — Catalog foundation

- Flyway V012 applies after V011, including four localized taxonomy variants.
- PostgreSQL schema tests cover seeded taxonomy and extensibility, private/group
  rules, profile and category/subject references, Unicode course-language
  labels and duplicate denial, and prohibition of publication.
- HTTP integration tests cover default-disabled catalog, protected native bearer
  and web cookie transport, localized data parity, bounds, missing category,
  non-synthetic denial, no-store, and denial of catalog mutations/course routes.
- Unit policy tests cover private/group capacity. Existing CI regression suites
  must pass before merging.
- No UI, public discovery, active teaching, recording or payment tests in this
  foundation stage. Real browser/device verification remains open from Phase 2.

## 3.2 — Teacher-owned course drafts
- Native and cookie HTTP tests cover actual approved and activated teachers,
  anonymous/unapproved/role-only denial, owner isolation, CSRF and wrong Origin,
  private/group constraints, invalid taxonomy, duplicate languages, ordered
  objectives, optimistic version conflict, discard and cascade, and eligibility
  loss/revocation with preserved private draft.
- V013 adds a dedicated teacher capability and ordered objectives.
- No frontend or physical device tests yet; no production launch.

## 3.3 — Course submission and review
- V014 extends private status lifecycle, review history and dedicated staff permission.
- HTTP integration covers incomplete submission, ownership/auth transport, CSRF,
  draft privacy, correction/edit/resubmit, stale versions, terminal rejection,
  approval and staging-only publication, MFA replay denial and teacher eligibility
  revalidation. Database retains the synthetic-only and non-public constraints.
- Production publication, catalog discovery and frontend integration remain gated.

## 3.4 — Web course management
- Enable the backend synthetic flags in `.env` (catalog, course management and
  course review, plus existing teacher/staff dependencies).
- Set `SENF_WEB_COURSES_ENABLED=true` in `apps/web/.env.local` alongside
  `SENF_WEB_AUTH_ENABLED=true`, `SENF_WEB_TEACHER_ENABLED=true` and the exact
  HTTPS origin/upstream. Admin requires `SENF_WEB_TEACHER_ADMIN_ENABLED=true`.
  Restart both processes after configuration changes. Defaults remain disabled.
- Sign in using an existing approved and activated synthetic teacher. From
  Account → My courses, create a private/group course with a category, subject,
  any teaching language and objectives. Verify required fields, save, reload,
  update and submit. Check draft discard confirmation with a separate draft.
- In another browser profile, use an enrolled synthetic test admin. Account →
  Course reviews; verify the submitted course, request corrections using a
  fresh code, then switch to teacher to edit/resubmit. Approve, then use a new
  unused code for staging publication. Verify teacher history and locked editing.
- Exercise rejection with a separate course, pagination, stale-version reload,
  expiry/unauthorized access, the four interface locales and light/dark themes.
  No real/public catalog, payment, recording or scheduling access is enabled.
- Automated web tests cover strict route allowlists, canonical pagination,
  payload limits, cookie-only proxy transport, Origin, multilingual course
  validation and status/reason rules. Browser/manual end-to-end with the live
  development database remains a separate verification step.
- Native course screens are covered in Phase 3.5 below.

## 3.5 — Native teacher course management

- In isolated native test builds only, set `EXPO_PUBLIC_SENF_NATIVE_COURSES_ENABLED=true`
  in `apps/mobile/.env.local` together with the existing native auth/teacher flags
  and exact trusted HTTPS API origin; enable backend course/catalog/review dependencies.
  Restart Expo. Native web export does not enable bearer auth.
- Sign in as an existing eligible, approved and activated synthetic teacher.
  Account → My courses; test empty list, pagination, category/subject selection
  in each locale, private/group capacity, Unicode languages and ordered objectives.
- Create a draft, edit/save, leave/reopen, submit and read review history.
  Request corrections through the existing web admin with fresh MFA, then
  edit/resubmit in the native app. Verify editing locks after submission and
  acceptance/rejection; staging publication is not publicly visible.
- Discard only a separate DRAFT after confirmation. Test conflict/uncertain
  mutation recovery by reloading, access revocation, expired credentials,
  disabled flags, direct routes, light/dark and right-to-left rendering.
- Automated native transport tests cover flag dependencies, no session,
  exact owner paths, bearer-only requests, versioned mutations, invalid paths,
  multilingual pagination and no automatic mutation replay.
- Native iOS/Android bundles are verified by CI; physical-device end-to-end
  interaction, trusted TLS and layout verification remain manual release gates.
