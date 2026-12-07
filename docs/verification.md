# Verification record

The release candidate was tested on Node.js 24.22.3 with a new, loopback-only embedded PostgreSQL 19 beta database. All seven migrations were applied from scratch. The application ran from the compiled Next.js standalone output. The data and account identities were synthetic.

| Check | Result |
| --- | --- |
| TypeScript type check and Next.js 16.5.0 production build | Passed |
| Vitest | 27 passed across domain, real PostgreSQL workflow and verification suites |
| Chromium with Playwright | 5 passed, including owner onboarding, invitation activation, policy editing, clock-in and out, history, export and sign-out |
| Automated axe checks | Zero violations in the tested desktop dashboard and Indonesian mobile workspace under the selected WCAG 2 A/AA and 2.1 A/AA rules |
| Dependency audit | npm reported zero known advisories across the installed dependency graph, including runtime |
| Retention preview | Executed inside a rolled-back transaction against the synthetic database |

The PostgreSQL tests exercised cross-tenant reads and writes, unscoped reads, role boundaries including auditor access to attendance without colleagues’ request details, concurrent punch submissions, invitation replay, session revocation, leave approval and conflicts, correction audit records, verification policy, geofence accuracy, manual review, private and expired evidence, and erasure. Domain tests covered overnight and daylight-saving calculations, reporting periods, late and early flags and CSV escaping.

## Screenshots

- [Administrator dashboard](screenshots/dashboard.png)
- [Employee workspace on mobile, in Indonesian](screenshots/employee-mobile.png)
- [Monthly report with department totals](screenshots/report.png)

## Remaining verification

A clean PostgreSQL 18 Docker Compose installation and second-cluster backup/restore passed on GitHub Actions. A standalone static Vercel [showroom](demo.md) is separate from the application database; its own browser suite checks headers, in-memory state and axe WCAG 2.1 AA rules on every view. The managed Vercel–Supabase app deployment path and real-device verification remain pending. Browser accessibility testing covered two screens and does not replace keyboard, screen-reader, or broader user testing.

Earlier versions of this record kept the repository private pending IP clearance and a licence decision. The licence is now AGPL-3.0-only. This publication repository is public and was created from a clean history; the original development repository remains private. This record does not state that an IP clearance review is complete. Native image dependencies require a packaging review before distribution.
