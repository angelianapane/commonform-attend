# Independent functional specification

The host operator authorises organisation creation. An owner sets the workspace's IANA timezone and default language, adds teams and workplaces and invites colleagues. A single-use invitation activates a personal account. Organisation roles control workforce views and administration. The employee can inspect personal history or request a correction.

The server supplies punch times. Concurrent requests cannot create a second open session or a second session for the same work date. Arrival and departure may use different work arrangements. Personal history and workforce reporting are distinct views. Supervisors report on their department. Auditors inspect records and logs. Historical calculations use the policy snapshot taken at clock-in.

The first deliverable prioritises onboarding, employee management, authentication, time policies, punching, history, admin overview, reports, CSV and a synthetic organisation. Subsequent development adds shifts, holiday and workday settings, leave reviews and optional verification. Camera and location are disabled on registration. Device permission failure routes to manual review.

Workflow documentation was reviewed read-only. General operational lessons were to verify duplicate handling, mixed work arrangements, overnight assignments and device fallback separately from status or production claims. Commonform's source, schema, visuals, policies and fixtures are independently authored.
