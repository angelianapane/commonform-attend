# Alpha release audit

This source release is intended for isolated evaluation with synthetic data. The reviewed development snapshot passed TypeScript checking, production build, 27 Vitest tests, five Playwright tests, and a Docker Compose backup and restoration exercise. These are historical verification results; the publication commit must independently pass its GitHub Actions checks. No independent security certification is claimed.

The project uses tenant-scoped database access, role-based authorisation, private evidence storage, and opt-in device verification. Review the [security policy](../../SECURITY.md) and deployment documentation before use. MFA, self-service recovery, real-device verification and broader accessibility testing remain open. Review source and dependency changes before every release.

The alpha is distributed as source only. Bundled binaries and container images require a separate distribution review. See [third-party notices](../../THIRD_PARTY_NOTICES.md).
