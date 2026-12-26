# Changelog

What changed and why, newest first. One entry per feature, matching one commit and one branch.

## Unreleased

### Specs for backend features 1 to 4 (S0.8), `docs/feature-specs`

- Added specs for the skeleton, catalog, signup and email verification.
- **Added to the plan: resending the verification email.** Links expire after 60 minutes and a second signup gives `409`, so without it a slow user could never get in. It counts as part of the email verification feature in `docs/scope.md`.
- **The email links to a page, not straight to the API.** Some mail scanners open every link, which would use up a single-use token before the user clicks it.
- For this build, the user asked for everything to be built in one go, so the "stop for review after the tests" step in `AGENTS.md` was skipped. Tests were still written from the spec for each feature.

### Database schema and categories (S0.5, S0.6)

- 9 tables in `001_init`, 7 categories in `002_seed_categories`. The decisions are in `docs/schema.md`.

### Database setup (S0.4)

- Separate test database, `db:rollback` and `db:reset`, and `src/db.js`, which exposes only `query(text, params)`.

### Repo setup and CI (S0.3, S0.7)

- Lint, tests, migrations, `npm audit` and a secret scan run on every push. `main` only accepts pull requests that pass.
