// Local synthetic development only. Persistent loopback cluster, no global installation.
import EmbeddedPostgres from "embedded-postgres";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import pg from "pg";
import { spawnSync } from "node:child_process";
const dir = process.env.LOCAL_DB_DIR ?? ".local",
  path = dir + "/env";
await mkdir(dir, { recursive: true, mode: 0o700 });
const secret = () => randomBytes(24).toString("hex");
try {
  await access(path);
} catch {
  const password = secret(),
    web = secret();
  await writeFile(
    path,
    [
      "MIGRATION_DATABASE_URL=postgresql://postgres:" +
        password +
        "@127.0.0.1:55432/postgres",
      "DATABASE_URL=postgresql://attend_web:" +
        web +
        "@127.0.0.1:55432/postgres",
      "APP_ORIGIN=http://localhost:3000",
      "REGISTRATION_KEY=" + secret(),
      "DEMO_PASSWORD=" + secret(),
      "TEST_DATABASE=synthetic",
    ].join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
}
process.loadEnvFile(path);
const url = new URL(process.env.MIGRATION_DATABASE_URL);
if (url.hostname !== "127.0.0.1" || url.port !== "55432")
  throw Error("Local database only");
const pgServer = new EmbeddedPostgres({
  databaseDir: dir + "/postgres",
  port: 55432,
  user: "postgres",
  password: url.password,
  authMethod: "scram-sha-256",
  postgresFlags: [
    "-c",
    "listen_addresses=127.0.0.1",
    "-c",
    "unix_socket_directories=",
  ],
  autoRehydrateSymlinks: true,
  onLog: () => {},
});
try {
  await readFile(dir + "/postgres/PG_VERSION");
} catch {
  await pgServer.initialise();
}
await pgServer.start();
const migration = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
  env: process.env,
  stdio: "inherit",
});
if (migration.status !== 0) {
  await pgServer.stop();
  process.exit(1);
}
const c = new pg.Client({ connectionString: url.toString() });
await c.connect();
try {
  if (
    !(await c.query("SELECT 1 FROM pg_roles WHERE rolname='attend_web'"))
      .rowCount
  ) {
    const pass = new URL(process.env.DATABASE_URL).password;
    if (!/^[a-f0-9]{48}$/.test(pass))
      throw Error("Unexpected local password format");
    await c.query(
      "CREATE ROLE attend_web LOGIN NOBYPASSRLS PASSWORD '" +
        pass +
        "' IN ROLE attend_runtime",
    );
  }
} finally {
  await c.end();
}
console.log(
  "Local synthetic database ready on 127.0.0.1:55432. Use node --env-file=.local/env for app commands.",
);
const stop = async () => {
  await pgServer.stop();
  process.exit(0);
};
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
