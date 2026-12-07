# Commonform Attend

**Time matters. People matter more.**

Commonform Attend is a self-hosted attendance workspace for small organisations. Teams can record office, remote and field work, review times and manage attendance policies in English or Indonesian.

> **v0.1.0-alpha · Synthetic-data evaluation.** This alpha is intended for isolated evaluation. Production HR use is outside its scope.

![Commonform Attend administrator dashboard with synthetic data](docs/screenshots/dashboard.png)

[Employee workspace on mobile](docs/screenshots/employee-mobile.png) · [Monthly report](docs/screenshots/report.png)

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
