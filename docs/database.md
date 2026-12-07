# Database guide

Sequential migrations under `db/` use the `attend` schema. `public.attend_migration` tracks applied files. The migration runner acquires an advisory lock and applies pending files in a transaction. Use a separate operator credential for migrations and retention.

| Data | Tables |
| --- | --- |
| Authentication | `identity`, `session`, `throttle` |
| Tenant settings and workforce | `organisation`, `department`, `office`, `member`, `shift`, `holiday` |
| Attendance and evidence | `attendance`, `verification` |
| Requests and privacy | `leave_category`, `leave_allowance`, `request`, `erasure` |
| Accountability | `audit` |

`attend_runtime` is a NOLOGIN role without BYPASSRLS. The application login assumes it within a transaction. Tenant, session digest, login email and invitation digest scopes are transaction-local. Authentication scopes are set only by server-side actions. Treat access to the database login as trusted infrastructure access because it can set those scopes. Keep direct PostgreSQL and browser-facing data APIs separate and keep `attend` out of exposed schemas.

The runtime can append audit entries and read scoped ones but lacks audit UPDATE/DELETE grants. User roles and person or supervisor department bounds are checked in services. Operators with privileged database access remain outside this boundary.

Use the scheduled retention job to clear expired photo bytes, old completed attendance, old prior-year leave, and expired session, invitation and rate-limit state. Active-year leave remains available for balance calculation. Open sessions and audit events are retained for operator review. Back up the database and verify a restore before upgrades.
