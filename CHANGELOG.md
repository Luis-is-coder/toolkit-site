# Changelog

What changed and why, newest first. One entry per feature, matching one commit. Choices are explained in [DECISIONS.md](DECISIONS.md); anything waiting on the owner is in [BLOCKED.md](BLOCKED.md).

## Unreleased

### Stronger password rules (OWASP)

- New passwords need at least 15 characters instead of 10, because there's no second login step.
- Signup and password reset refuse passwords known from data leaks. Only 5 characters of a hash are sent to Have I Been Pwned.
- The Privacy Policy explains this check.

### README, launch runbook and weekly clean-up (S4)

- `README.md` explains the structure and how to run the site.
- `docs/launch.md` has the production setup, launch order and rollback steps.
- A weekly job runs the account clean-up. It does nothing until its secret is set.
- Added the test-result pictures of the seven toolkits.

### Security review of the backend (S2.5)

- Fixed: a session now really ends after 7 days. Before, each request extended it, so a stolen cookie could work forever.
- Fixed: wrong passwords are now also counted per account, which stops guessing from many addresses.
- Fixed: pages that read the database have a rate limit, and a database that can't be reached gives an error instead of hanging.
- All findings, also the accepted ones, are in `docs/security-review.md`.

### Privacy Policy, Terms and Contact (S3.7)

- The Privacy Policy shows its version, which is the same number saved with every consent record.
- New setting `CONTACT_EMAIL`, shown on the contact page and required in production.
- On phones, the download tag now comes before the README.

### Web pages (S2.6, S2.7, S2.8)

- Home, category, toolkit, signup, login, password reset, email confirmation, unsubscribe, account, 404 and 500 pages.
- Plain HTML, CSS and JavaScript with no framework or build step. The server fills in titles and summaries, so links preview properly.
- The home page is a tool board: filled shapes are categories with toolkits, dashed outlines are still empty.
- A strict content security policy: scripts only from this site and Cloudflare Turnstile.

### Account, unsubscribe and clean-up (S2.2)

- `/api/me` (view, change marketing choice, delete account), `/api/me/downloads` and `/api/unsubscribe`.
- `npm run db:cleanup` does the weekly removal of unverified and deleted accounts.
- The feedback form from this session was left out, because `docs/later.md` moved it out of v1.

### Gated downloads (S2.1)

- `POST /api/toolkits/:slug/download` for verified users, with a signed link that lasts 5 minutes.
- The link signing (AWS Signature V4) is about 50 lines in `src/services/storage-service.js`, checked against AWS's published example. The official SDK would add dozens of packages for this one function.
- Locally, the app can act as its own storage provider, so downloads work without an account.

### Rate limits, CAPTCHA and CSRF (S1.8)

- Limits on login, signup and email links; Turnstile on signup; and an `Origin` check on every request that changes something.
- Chose the `Origin` check over CSRF tokens. The reasons are in `docs/features/abuse-protection.md`.
- Signup fails closed: if Cloudflare can't confirm the visitor is human, no account is made.

### Password reset (S1.7)

- `POST /api/auth/password-reset` and `/confirm`. A reset ends all of the user's sessions, in the same SQL statement that changes the password.
- The answer to a reset request is the same, and just as fast, for unknown emails.

### Login and logout (S1.6)

- Sessions are stored in Postgres, with a new ID on each login. Logging out deletes the row, so a copied cookie stops working.
- `GET /api/auth/session` returns `null` for visitors, not an error, because every page asks for it.

### Email verification (S1.5)

- `GET /api/auth/verify` and `POST /api/auth/resend-verification`. Only a hash of each token is stored.
- Resending answers before it looks up the account, so neither the message nor the timing shows whether an email is registered.

### Signup and consent (S1.4)

- `POST /api/auth/signup`, with argon2id hashing, consent logging and a verification email through Resend.
- `src/db.js` still exposes only `query()`. The user and consent rows are saved together by writing both in one SQL statement, so transactions aren't needed.
- With the fake email key from `.env.example`, emails are printed in the terminal, so the whole flow works locally without an account.
- Tests replace `fetch` with a fake, so they never contact a real service.

### Catalog API (S1.3)

- `GET /api/categories`, `/api/toolkits` and `/api/toolkits/:slug`.
- An unpublished toolkit gives the same 404 as a missing one, so its name can't be guessed.
- The tests plant a secret file path and scan every response for it, so a careless query fails CI.
- `src/validate.js` turns `zod` errors into one message per field, which the forms show next to each input.

### Hosting plan (S1.2)

- `docs/hosting.md` compares free tiers and recommends Render, Neon, Cloudflare R2 and Resend, all but email in or near Singapore.
- `render.yaml` describes the staging service, with migrations as part of each deploy. Nothing is deployed: that needs the owner's accounts.
- The number of proxies to trust is a setting (`TRUST_PROXY_HOPS`), because a wrong value would make rate limits count every visitor as one.

### App skeleton (S1.1)

- Express app with security headers, a body size limit, a central error handler, JSON 404s and `/healthz`.
- `src/config.js` now checks every variable at startup, so a wrong setup fails at deploy time and not on a user's first request.
- `npm run dev` uses Node's own `--watch` and `--env-file`, so `nodemon` and `dotenv` aren't needed.
- Each test run rebuilds the test database, so old rows can't affect results.
- `.env.example` uses Cloudflare's public test keys, so the CAPTCHA works locally without an account.
- Installed the packages named in the session prompts: `express`, `helmet`, `zod`, `argon2`, `express-session`, `connect-pg-simple`, `express-rate-limit` and `supertest`. All are MIT.

### Specs for backend features 1 to 4 (S0.8)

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
