# Feature: database setup

Local databases, migration scripts and the one module that talks to Postgres.

- **Databases:** one Docker container with `toolkit_site` (development) and `toolkit_site_test` (tests).
- **`src/config.js`** exports `databaseUrl`. It uses `DATABASE_URL`, or `TEST_DATABASE_URL` when `NODE_ENV` is `test`. If the one it needs is missing, it throws an error naming the variable. It never falls back from the test URL to the development one.
- **`src/db.js`** exports only `query(text, params)`, backed by a `pg` Pool. Failed queries reject.
- **`npm run db:migrate`** applies new migrations. **`npm run db:rollback`** undoes the latest one.
- **`npm run db:reset`** deletes everything in the `public` schema of the `DATABASE_URL` database (where all our tables live), then runs every migration.
- All three scripts pass extra arguments to `node-pg-migrate`.

Security rules:

- `db:reset` refuses any host except `localhost`, `127.0.0.1` or `::1`, before connecting. This includes a host set through `?host=` in the URL.
- Error messages never print the connection URL or password.
