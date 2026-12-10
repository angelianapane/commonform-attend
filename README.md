# Commonform Attend

**Time matters. People matter more.**

Commonform Attend is an **open-source, self-hosted employee attendance and time tracking system** for small organisations. It brings together clock-in and clock-out, shift management, leave requests, attendance corrections, and HR reporting for office, remote, and field teams.

Built with Next.js and PostgreSQL, it supports multiple organisations, role-based access, and English and Indonesian interfaces. Photo and location checks are optional and disabled by default, so organisations can evaluate attendance workflows without making surveillance the default.

*Bahasa Indonesia: aplikasi absensi karyawan open source yang dapat di-host sendiri, dengan pencatatan presensi, pengaturan shift, pengajuan cuti, dan laporan kehadiran.*

> **v0.1.0-alpha · Synthetic-data evaluation.** This alpha is intended for isolated evaluation. Production HR use is outside its scope.

[![Live demo: try the interactive showroom](https://img.shields.io/badge/Live_demo-Try_the_showroom-20392E?style=for-the-badge)](https://commonform-attend-alpha-demo.vercel.app/)
[![Licence: AGPL-3.0-only](https://img.shields.io/badge/Licence-AGPL--3.0--only-244F3E?style=for-the-badge)](LICENSE)
[![Release: v0.1.0-alpha](https://img.shields.io/badge/Release-v0.1.0--alpha-617467?style=for-the-badge)](docs/release/v0.1.0-alpha.md)

## Live demo and portfolio

| | |
| --- | --- |
| **Live interactive demo** | <https://commonform-attend-alpha-demo.vercel.app/> |
| **Product screenshots** | [Showroom screenshots](docs/portfolio/README.md#showroom-screenshots) · [Self-hosted app screenshots](docs/portfolio/README.md#self-hosted-application-screenshots) |
| **Portfolio gallery** | [docs/portfolio](docs/portfolio/README.md) · [Showroom notes](docs/portfolio/showroom-notes.md) |
| **Documentation** | [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md) · [Showroom](docs/demo.md) · [Verification](docs/verification.md) |
| **Source code** | <https://github.com/angelianapane/commonform-attend-publication> |
| **Installation guide** | [docs/installation.md](docs/installation.md) |

The live demo is an **interactive, browser-only showroom** with a fictional organisation, Alder Studio. It has no server, database, sign-in or tracking. Everything you change stays in your browser tab and resets when you reload. The product itself is a **self-hosted attendance system**: you install it with PostgreSQL on infrastructure you control.

[![Commonform Attend showroom dashboard with fictional Alder Studio data](docs/portfolio/screenshots/01-desktop-dashboard.png)](https://commonform-attend-alpha-demo.vercel.app/)

### Gallery

| | | |
| --- | --- | --- |
| [![Dashboard](docs/portfolio/screenshots/01-desktop-dashboard.png)](docs/portfolio/screenshots/01-desktop-dashboard.png)<br>[Dashboard](docs/portfolio/screenshots/01-desktop-dashboard.png) | [![Attendance register](docs/portfolio/screenshots/03-admin-register.png)](docs/portfolio/screenshots/03-admin-register.png)<br>[Attendance register](docs/portfolio/screenshots/03-admin-register.png) | [![Reports](docs/portfolio/screenshots/04-reports.png)](docs/portfolio/screenshots/04-reports.png)<br>[Monthly reports](docs/portfolio/screenshots/04-reports.png) |
| [![Product introduction](docs/portfolio/screenshots/05-product-introduction.png)](docs/portfolio/screenshots/05-product-introduction.png)<br>[Product introduction](docs/portfolio/screenshots/05-product-introduction.png) | [![Attendance timeline](docs/portfolio/screenshots/06-desktop-attendance-timeline.png)](docs/portfolio/screenshots/06-desktop-attendance-timeline.png)<br>[Attendance timeline and history](docs/portfolio/screenshots/06-desktop-attendance-timeline.png) | [![Leave request](docs/portfolio/screenshots/07-leave-request-dialog.png)](docs/portfolio/screenshots/07-leave-request-dialog.png)<br>[Leave request](docs/portfolio/screenshots/07-leave-request-dialog.png) |
| [![Attendance correction](docs/portfolio/screenshots/08-correction-request-dialog.png)](docs/portfolio/screenshots/08-correction-request-dialog.png)<br>[Attendance correction](docs/portfolio/screenshots/08-correction-request-dialog.png) | [![Request review](docs/portfolio/screenshots/09-admin-requests-review.png)](docs/portfolio/screenshots/09-admin-requests-review.png)<br>[Request review](docs/portfolio/screenshots/09-admin-requests-review.png) | [![Employees directory](docs/portfolio/screenshots/10-employees-directory.png)](docs/portfolio/screenshots/10-employees-directory.png)<br>[Employees directory](docs/portfolio/screenshots/10-employees-directory.png) |
| [![Employee profile](docs/portfolio/screenshots/11-employee-profile.png)](docs/portfolio/screenshots/11-employee-profile.png)<br>[Employee profile](docs/portfolio/screenshots/11-employee-profile.png) | [![Policy settings](docs/portfolio/screenshots/12-policy-settings.png)](docs/portfolio/screenshots/12-policy-settings.png)<br>[Policy and privacy settings](docs/portfolio/screenshots/12-policy-settings.png) | [![Indonesian overview](docs/portfolio/screenshots/13-indonesian-overview.png)](docs/portfolio/screenshots/13-indonesian-overview.png)<br>[Indonesian overview](docs/portfolio/screenshots/13-indonesian-overview.png) |
| [![Attendance record](docs/portfolio/screenshots/16-attendance-record-details.png)](docs/portfolio/screenshots/16-attendance-record-details.png)<br>[Attendance record details](docs/portfolio/screenshots/16-attendance-record-details.png) | [![Mobile attendance](docs/portfolio/screenshots/02-mobile-employee-attendance.png)](docs/portfolio/screenshots/02-mobile-employee-attendance.png)<br>[Mobile attendance](docs/portfolio/screenshots/02-mobile-employee-attendance.png) · [Mobile navigation](docs/portfolio/screenshots/15-mobile-navigation.png) | [![Indonesian requests on mobile](docs/portfolio/screenshots/14-mobile-indonesian-requests.png)](docs/portfolio/screenshots/14-mobile-indonesian-requests.png)<br>[Indonesian requests on mobile](docs/portfolio/screenshots/14-mobile-indonesian-requests.png) |

The self-hosted application itself, with its synthetic seed: [administrator dashboard](docs/screenshots/dashboard.png) · [employee workspace on mobile, in Indonesian](docs/screenshots/employee-mobile.png) · [monthly report](docs/screenshots/report.png)

## Features

- Organisation registration, invitations, departments, offices and six role scopes.
- Server-timed clock-in and clock-out, mixed work arrangements, overnight shifts, breaks and holidays.
- Personal history, daily through monthly reports, CSV, printable registers and audit events.
- Leave, correction and manual-verification workflows, plus personal data export and erasure.

## Try a clean installation

With Docker and Compose v2, create an untracked `.env` in the repository. Set distinct random values for `POSTGRES_PASSWORD`, `WEB_PASSWORD`, and `REGISTRATION_KEY`. Generate each with `openssl rand -hex 32`. For local evaluation set `APP_ORIGIN=http://localhost:3000`.

```sh
docker compose up --build
```

Open <http://localhost:3000> and register a synthetic organisation with your registration key. To try the seeded Alder Studio workspace or run without Docker, follow the [installation guide](docs/installation.md). The [interactive showroom](docs/demo.md) in `demo/` is a separate, static, browser-only illustration with fictional data. Each page keeps its own disposable attendance state.

## Architecture and privacy

The Next.js server handles sessions and authorisation. PostgreSQL holds organisation data and enforces tenant row-level security. The application uses a restricted database role, with separate credentials for migrations. No hosted authentication or database vendor is required.

Photo and location checks start disabled. When enabled for evaluation, location is checked once per requested office punch and coordinates are discarded. Photos are normalised, stored privately, and expire. A manual path remains available. Keep test accounts, uploads, backups and credentials synthetic and isolated. [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md)

## Known limitations

The alpha supports one workspace per account email and one work session per scheduled work date. Device verification has limited assurance. MFA, self-service account recovery, and broader accessibility testing are pending. The deployment guide describes HTTPS, backup restoration, operator access and retention. [Deployment and recovery](docs/deployment.md) · [Roadmap](ROADMAP.md)

| Resources | |
| --- | --- |
| [Administrator guide](docs/administrator.md) | [Employee guide](docs/employee.md) |
| [Database guide](docs/database.md) | [Verification](docs/verification.md) |
| [Contributing](CONTRIBUTING.md) | [Security reporting](SECURITY.md) |
| [Alpha release notes](docs/release/v0.1.0-alpha.md) | [Third-party notices](THIRD_PARTY_NOTICES.md) |

The project source is licensed under the [GNU Affero General Public License v3.0 only (AGPL-3.0-only)](LICENSE). Copyright © 2026 Commonform contributors. Third-party components retain their original terms.

Commonform builds better systems for everyone.
