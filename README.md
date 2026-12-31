# toolkit-site

A website where developers download free, tested toolkits: seed data, configs, test suites, checklists and more. Browsing is open to everyone. Downloading needs a free account with a confirmed email.

**Status:** built and tested locally. Not deployed yet. [BLOCKED.md](BLOCKED.md) lists what's left before launch.

The toolkits live in a separate private repo, `toolkit-packs`, which tests them and publishes them to this site.

## Run it on your computer

You need Node.js 24, Docker, Git and [gitleaks](https://github.com/gitleaks/gitleaks).

1. Install the packages: `npm ci`
2. Start Postgres: `docker compose up -d --wait`
3. Copy `.env.example` to `.env`. The example values work as they are.
4. Create the tables: `npm run db:migrate`
5. Start the site: `npm run dev`, then open <http://localhost:3000>

No accounts are needed locally. Emails appear in the terminal, so copy the verification link from there. Files are kept in `.dev-storage/`. The CAPTCHA uses Cloudflare's test keys and needs internet.

The site starts with 7 empty categories. To fill them, keep it running and follow the README of `toolkit-packs`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the site and restart on changes |
| `npm test` | Run all tests. Needs Postgres from step 2 |
| `npm run lint` | Check code and formatting |
| `npm run db:migrate` | Apply new migrations |
| `npm run db:rollback` | Undo the latest migration |
| `npm run db:reset` | Empty the local database and build it again |
| `npm run db:cleanup` | Remove old unverified and deleted accounts |

## How it fits together

```
Browser ──> Express app (src/) ──> Postgres      users, sessions, toolkits
   │             │
   │             ├──> Resend                     emails
   │             ├──> Have I Been Pwned          leaked password check
   │             └──> Cloudflare Turnstile       "are you human" check on signup
   │
   └──> private storage bucket (R2)              zips, only with a 5-minute link
```

A request passes through these layers:

1. `src/app.js` sets security headers, rate limits, the same-site check and the session.
2. `src/routes/` checks the input and calls a service.
3. `src/services/` holds the logic and the SQL.
4. `src/middleware/errors.js` turns every error into a safe answer.

## What's where

| Path | What it is |
| --- | --- |
| `src/` | The server |
| `views/` | The text of each page, wrapped by `layout.html` |
| `public/` | CSS, browser scripts, icons and test-result pictures |
| `migrations/` | Database changes, in order |
| `scripts/` | Database reset and clean-up |
| `tests/` | One file per feature |
| `docs/features/` | One short spec per feature. Start here to understand one |
| `docs/schema.md` | The tables and why they look like that |
| `docs/hosting.md`, `docs/launch.md` | How to deploy, launch and roll back |
| `docs/security-review.md` | Findings of the security review |
| `docs/scope.md`, `docs/later.md` | What v1 is, and what it isn't |
| `AGENTS.md` | Rules for AI agents that work here |

## Trace how it was built

- `git log --oneline --reverse` shows the build order, with one commit per feature.
- [CHANGELOG.md](CHANGELOG.md) says what changed and why.
- [DECISIONS.md](DECISIONS.md) lists the choices made along the way.

## Licence

MIT. See [LICENSE](LICENSE).
