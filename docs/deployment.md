# Deployment and recovery

Use Node.js 24, a private PostgreSQL 18 instance or compatible managed Postgres, a verified HTTPS origin and separate database identities. The app's production environment needs `DATABASE_URL`, `APP_ORIGIN` and, when accepting new organisations, `REGISTRATION_KEY`. `APP_ORIGIN` must be exactly the public-facing origin with no trailing slash. Never use the migration or a Supabase service-role credential as the web login.

## Self-hosted

Use the [Compose installation](installation.md) or run the standalone build with `npm run build` and `npm start`. Put a reverse proxy in front of the loopback listener. Set HTTPS, a request size cap above the supported 512 kB punch body, timeouts, and ingress rate limits on authentication and export endpoints. Keep the database private and configure its TLS and firewall as appropriate.

For a PostgreSQL database you operate separately, run `npm run db:migrate` with the offline `MIGRATION_DATABASE_URL`, then execute this as the operator with your own password:

```sql
CREATE ROLE attend_web LOGIN NOSUPERUSER NOCREATEROLE NOBYPASSRLS PASSWORD 'replace-with-a-random-secret';
GRANT attend_runtime TO attend_web;
```

Configure the web process with the corresponding restricted URL. Size the PostgreSQL connection budget for up to four connections per web process.

## Vercel and Supabase PostgreSQL

From an operator environment, initialise an isolated Supabase project or database, run migrations with the operator URL and create the restricted web role. Use Supabase's Connect screen to choose the direct TLS endpoint or a suitable pooler. The DNS and user syntax differ between endpoints. Verify that the selected connection allows the custom login and preserves transaction-local role and settings across a transaction. Keep the schema outside the Supabase Data API and use TLS certificate verification. Configure a private Vercel project with the root Next.js app, the production environment variables above and deployment protection enabled. Configure previews independently or omit production database credentials from preview environments.

The [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres) describes networking and pooler options. The managed path requires a staging smoke test in the selected project before real data is introduced.

## Backup and restore

Schedule encrypted PostgreSQL backups using your provider or `pg_dump -Fc` with an appropriately privileged operator. Back up cluster roles separately for self-hosting. Store access credentials separately from backups. Evidence lives in the database and is covered by the same backup. Set your backup expiration schedule and document the expected recovery window.

Restore into a new private staging database, recreate runtime grants, revoke restored sessions before exposing the new database, verify attendance and evidence access, and verify that tenant isolation still holds. After restoring a backup, run the retention preview to identify expired data. Test recovery before switching any live endpoint.

Run `npm run db:retention` from an isolated operator job to preview changes. Run `npm run db:retention -- --apply` after review. Schedule the apply only after validating the retention policy. The operator role needs BYPASSRLS and the required table privileges. Where a managed provider restricts that role, have the platform operator run equivalent scoped maintenance and verify it in staging.
