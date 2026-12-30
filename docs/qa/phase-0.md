# Phase 0 gates

## Local evidence
- [x] Dependency installation and peer compatibility check
- [x] TypeScript typecheck for web, mobile and shared packages
- [x] Web lint and web production build
- [x] Shared health-client unit tests (3 passing)
- [x] Expo JS exports for iOS, Android and web (not native binaries)

## Remaining before M0 completion
- [x] GitHub Actions pass, including Java 21 test and PostgreSQL Flyway smoke (run 52724433465)
- [ ] Physical iOS and Android development builds
- [ ] Live media SDK/provider compatibility spike
- [ ] Approved token assets/fonts and human-reviewed locale dictionaries
- [ ] Branch protection, staging isolation and API generation

The local workspace has a JRE, not javac, and no Docker. Maven dependencies resolved but Java compilation and database runtime tests need a JDK/Docker-enabled runner.
No production launch, payment integrations or real student data.
