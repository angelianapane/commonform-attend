# Commonform Attend

[![Commonform Attend — open-source employee attendance and time tracking. Promotional product illustration.](commonform-attend-banner.png)](https://commonform-attend-alpha-demo.vercel.app/)

**Time matters. People matter more.**

Open-source employee attendance and time tracking software for small organisations. Manage attendance, shifts, leave and reports in one self-hosted workspace.

[![Try the live demo](https://img.shields.io/badge/Live_demo-Explore_Commonform-20392E?style=for-the-badge)](https://commonform-attend-alpha-demo.vercel.app/)
[![Licence](https://img.shields.io/badge/Licence-AGPL--3.0--only-244F3E?style=for-the-badge)](LICENSE)
[![Release](https://img.shields.io/badge/Release-v0.1.0--alpha-617467?style=for-the-badge)](docs/release/v0.1.0-alpha.md)

[Installation guide](docs/installation.md) · [Product gallery](docs/portfolio/README.md) · [Roadmap](ROADMAP.md)

> Early alpha for isolated, synthetic-data evaluation. Not intended for production HR use yet.

## Everything you need to manage attendance

| Feature | What you can do |
| --- | --- |
| **Attendance tracking** | Clock in and out for office, remote and field work. Review personal attendance history. |
| **Shift management** | Manage work schedules, overnight shifts, breaks and holidays. |
| **Leave and corrections** | Submit leave and attendance correction requests, review requests and handle manual verification. |
| **Employee management** | Organise teams by department and workplace, invite employees and assign roles. |
| **HR reporting** | View daily and monthly reports, export CSV files and print attendance registers. |
| **Multiple organisations** | Keep organisation data separate with six role scopes and database-level tenant isolation. |
| **Privacy controls** | Keep photo and location checks off by default, with personal data export and erasure workflows. |
| **English and Indonesian** | Use the workspace in either language, on desktop or mobile. |

## Take a look around

[![Commonform Attend showroom dashboard with fictional Alder Studio data](docs/portfolio/screenshots/01-desktop-dashboard.png)](https://commonform-attend-alpha-demo.vercel.app/)

| Attendance register | Monthly reports | Employee directory |
| --- | --- | --- |
| [![Attendance register](docs/portfolio/screenshots/03-admin-register.png)](docs/portfolio/screenshots/03-admin-register.png) | [![Reports](docs/portfolio/screenshots/04-reports.png)](docs/portfolio/screenshots/04-reports.png) | [![Employees](docs/portfolio/screenshots/10-employees-directory.png)](docs/portfolio/screenshots/10-employees-directory.png) |

| Leave requests | Attendance corrections | Mobile attendance |
| --- | --- | --- |
| [![Leave](docs/portfolio/screenshots/07-leave-request-dialog.png)](docs/portfolio/screenshots/07-leave-request-dialog.png) | [![Corrections](docs/portfolio/screenshots/08-correction-request-dialog.png)](docs/portfolio/screenshots/08-correction-request-dialog.png) | [![Mobile](docs/portfolio/screenshots/02-mobile-employee-attendance.png)](docs/portfolio/screenshots/02-mobile-employee-attendance.png) |

[See all showroom screenshots](docs/portfolio/README.md#showroom-screenshots) · [See the self-hosted application](docs/portfolio/README.md#self-hosted-application-screenshots)

The live demo is a browser-only showroom featuring a fictional organisation, Alder Studio. No account is needed. Changes stay in your browser tab and reset when you reload. The self-hosted application is separate and uses PostgreSQL on infrastructure you control.

## Your team. Your data.

The Next.js server handles sessions and authorisation. PostgreSQL holds organisation data and enforces tenant row-level security. The application uses a restricted database role, with separate credentials for migrations. No hosted authentication or database vendor is required.

Photo and location checks start disabled. When enabled for evaluation, location is checked once per requested office punch and coordinates are discarded. Photos are normalised, stored privately, and expire. A manual path remains available. Keep test accounts, uploads, backups and credentials synthetic and isolated. [Architecture](docs/architecture.md) · [Privacy](docs/privacy.md)

Built with **Next.js, TypeScript, PostgreSQL and Docker**.

## Get started

With Docker and Compose v2, create an untracked `.env` in the repository. Set distinct random values for `POSTGRES_PASSWORD`, `WEB_PASSWORD`, and `REGISTRATION_KEY`. Generate each with `openssl rand -hex 32`. For local evaluation set `APP_ORIGIN=http://localhost:3000`.

```sh
docker compose up --build
```

Open <http://localhost:3000> and register a synthetic organisation with your registration key. To try the seeded Alder Studio workspace or run without Docker, follow the [installation guide](docs/installation.md). The [interactive showroom](docs/demo.md) in `demo/` is a separate, static, browser-only illustration with fictional data. Each page keeps its own disposable attendance state.

## Project status

The alpha supports one workspace per account email and one work session per scheduled work date. Device verification has limited assurance. MFA, self-service account recovery, and broader accessibility testing are pending. The deployment guide describes HTTPS, backup restoration, operator access and retention. [Deployment and recovery](docs/deployment.md) · [Roadmap](ROADMAP.md)

## Documentation

| Resources | |
| --- | --- |
| [Administrator guide](docs/administrator.md) | [Employee guide](docs/employee.md) |
| [Database guide](docs/database.md) | [Verification](docs/verification.md) |
| [Contributing](CONTRIBUTING.md) | [Security reporting](SECURITY.md) |
| [Alpha release notes](docs/release/v0.1.0-alpha.md) | [Third-party notices](THIRD_PARTY_NOTICES.md) |

The project source is licensed under the [GNU Affero General Public License v3.0 only (AGPL-3.0-only)](LICENSE). Copyright © 2026 Commonform contributors. Third-party components retain their original terms.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/angelianapane/commonform-attend/issues). If Commonform Attend is useful to you, consider giving the repository a star.

## Bahasa Indonesia

Commonform Attend adalah aplikasi absensi karyawan open source yang dapat di-host sendiri, dengan fitur presensi, pengaturan shift, pengajuan cuti, koreksi kehadiran, dan laporan absensi. Tersedia dalam bahasa Indonesia dan Inggris. Versi alpha ini ditujukan untuk evaluasi menggunakan data sintetis.

---

**Commonform builds better systems for everyone.**
