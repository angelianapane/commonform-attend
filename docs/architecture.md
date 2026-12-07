# Architecture

Next.js App Router renders the bilingual workspace and serves same-origin form endpoints on Node.js. Zod validates input. PostgreSQL provides the source of truth for attendance, organisation policy, authentication and proof retention. The system uses ordinary HTML forms, small device-permission components and server-rendered reports. The chart uses CSS and real query results. The interface follows a warm neutral and forest-green palette using system fonts.

The login creates a random session token in an HTTP-only cookie. PostgreSQL stores only the hash. The backend sets a transaction-local tenant from the validated session, checks the actor's role and executes queries as a restricted database role. Tenant policies protect every tenant-owned table. Composite keys and foreign keys enforce tenant consistency across linked records. People may belong to one workspace per email address in this version.

The database serialises punches per employee, supplies the timestamp and enforces one session per work date and one open session. An attendance record snapshots the timezone, expected timestamps, grace and break. Reports calculate net elapsed time from that snapshot. Calendar holidays and unscheduled workdays suppress late and early flags. Flexible schedules skip punctuality flags.

Optional browser verification performs one location check or a camera capture on request. Server-side image validation re-encodes evidence before private database storage. A checked location becomes a verification outcome without keeping coordinates. Manual review works through the same punch and request workflow.

The application uses plain PostgreSQL and portable local authentication. Supabase is an optional PostgreSQL host. Supabase Auth and object storage adapters are future work. Custom CSS and native HTML reports keep the interface lightweight. This version uses neither Tailwind nor a chart library.
