# AGENTS.md

Rules for any AI agent working in this repo. `toolkit-site` is a free, account-gated site for downloading developer toolkits: frontend, API, migrations and tests. The toolkits themselves live in the private `toolkit-packs` repo.

Read before starting:

- `docs/scope.md`: the frozen v1 scope. If a task isn't covered there, stop and ask.
- `docs/later.md`: out of scope. Don't build anything on it.
- `docs/features/<name>.md`: the spec for the feature you're working on.

## Stack

| Part | Version |
| --- | --- |
| Node.js | 24 LTS |
| Express | 5.x |
| PostgreSQL | 17 |
| `pg` | 8.x |
| `zod` (input validation) | 4.x |
| `node-pg-migrate` (migrations) | 9.x |
| Jest | 30.x |
| Supertest | 7.x |
| ESLint / Prettier | 10.x / 3.x |

JavaScript with CommonJS modules (`require`), no TypeScript. Once `package.json` and the lockfile exist, they are the source of truth for exact versions. Check the official docs for these major versions, not older examples.

## Folder layout

Create folders when a feature first needs them.

```
src/
  app.js          builds the Express app, doesn't listen (tests import this)
  server.js       starts the app
  config.js       only place that reads process.env; crashes on a missing variable
  db.js           db.query(text, params) wrapper around pg
  errors.js       AppError: an error that is safe to show to the client
  routes/         HTTP only: validate input, call a service, send the response
  services/       business logic and SQL
  middleware/     auth, CSRF, rate limits, 404 and error handlers
views/            page bodies, wrapped by layout.html
public/           CSS, browser scripts and images; never toolkit files
migrations/       node-pg-migrate files
scripts/          command-line scripts run through npm
tests/            Jest + Supertest, one file per feature
docs/             scope, schema, route list
docs/features/    one spec per feature
```

## Naming

- Files and folders: `kebab-case` (`password-reset.js`)
- Feature files share one name: `docs/features/login.md`, `tests/login.test.js`, branch `feature/login`
- Variables and functions: `camelCase`. Classes: `PascalCase`. Constants: `UPPER_SNAKE_CASE`
- Tables and columns: `snake_case`, tables plural (`auth_tokens`)
- API paths: `/api/...`, lowercase, plural nouns, slugs instead of IDs (`/api/toolkits/:slug`)
- Environment variables: `UPPER_SNAKE_CASE`, listed in `.env.example` with fake values

## Hard rules

1. **Parameterized SQL only.** Use `$1, $2` placeholders through `db.query(text, params)`. Never build SQL from strings. For dynamic column names or sort order, pick from a fixed allowlist.
2. **Never read, print or edit `.env`** or any `.env.*` file except `.env.example`. If a variable is needed, add a fake value to `.env.example` and tell the user. Never put real secrets or user data in code, tests, logs or chat.
3. **Never expose `file_path`** or a permanent bucket URL in a response, page, log or error message. List the columns you select; no `SELECT *`. Only the download route may return a file link, and it must be a signed URL that expires in 5 minutes.
4. **Every route has a test** covering the happy path, each error case in the spec, and auth where it applies. Never edit, skip or weaken a test to make it pass.
5. **All errors go through the central error handler.** Routes don't send their own 500s. Log details on the server with a request ID; send the client a generic message with no stack trace or SQL.
6. **No new dependency without asking.** This includes dev dependencies. Give the package name, why it's needed and its licence, then wait for a yes.

Also:

- Validate all input on the server with `zod`. Check auth on the server, not just in the UI.
- Change the schema only through a new migration that can be rolled back. Never edit one that has been merged.

## Workflow

One feature per prompt and per branch.

1. The user writes the spec in `docs/features/<name>.md`. If it's missing or unclear, ask; don't guess.
2. Write the tests only. Run them, confirm they fail, then stop so the user can review them.
3. Write the smallest code that makes them pass, without changing the tests.
4. Run `npm test` and `npm run lint`, and show the real output.

Keep diffs small enough to review line by line. If the same bug beats you twice, stop and explain the likely causes. The user reviews, and merges only when CI is green.

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install the exact versions in the lockfile |
| `npm run dev` | Start the site locally and restart on changes (reads `.env`) |
| `npm start` | Start the site the way a host does (no `.env`) |
| `npm test` | Run all tests |
| `npm test -- tests/<name>.test.js` | Run one feature's tests |
| `npm run lint` | Run ESLint |
| `npm run db:migrate` | Apply migrations to the database in `DATABASE_URL` |
| `npm run db:rollback` | Undo the latest migration |
| `npm run db:cleanup` | Remove old unverified and deleted accounts, and expired tokens and sessions |
| `npm run db:reset` | Wipe the local database and run every migration again |

Run migrations and tests against the local database only, never staging or production. If a script is missing from `package.json`, say so; don't invent a replacement.
