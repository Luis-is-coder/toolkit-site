# v1 Scope (frozen)

Source: *Developer Toolkit Site — AI Build Workflow v2*, Phase 0 step 6.
Frozen on 2026-12-23. Anything not on this list goes in [later.md](later.md). Changing this list needs a written reason in this file.

## Features

- [ ] **Catalog**: the 7 categories, a category page, a toolkit page. Shows published toolkits only and never exposes `file_path` or bucket URLs.
- [ ] **Signup / login**: validated signup, hashed passwords, server-side sessions, logout that ends the session on the server. The opt-in box starts unticked.
- [ ] **Email verification**: single-use, expiring token. Unverified accounts can't download.
- [ ] **Password reset**: request and confirm. The response is the same whether or not the email exists, the token works once, and old sessions end.
- [ ] **Gated download**: logged-in, verified users only. Records a `download_events` row, upserts `user_access` and returns a signed URL that expires in 5 minutes.
- [ ] **Account settings**
  - [ ] Marketing consent toggle. Each change writes a `consent_events` row.
  - [ ] Delete account, with a confirm step. Removes personal data and ends the session.
- [ ] **Legal pages**: Privacy Policy (versioned, includes the future-operator transfer sentence), Terms of Use, Contact.
- [ ] **Admin-free upload script**: `npm run pack <slug>` builds, scans, hashes and uploads toolkits. There is no admin UI.

## Required by the features above

These are the baseline the v1 features need. They are not extra features.

- [ ] Rate limiting on signup, login and reset, plus a CAPTCHA on signup
- [ ] CSRF protection on every state-changing route
- [ ] Secure cookies (httpOnly, secure, sameSite=lax)
- [ ] 404 and 500 pages
- [ ] No tracking cookies: cookieless analytics or none
- [ ] At least one toolkit per category passes the Phase 6 pipeline

## Hard constraints

- [ ] No income of any kind: no payments, ads, donations, sponsorships, paid newsletter or affiliate links
- [ ] Every toolkit ships with an MIT `LICENSE` and passes a dependency licence check
- [ ] AI output is never asked to reproduce an existing repo, template or paid product

## Open questions

The workflow doc builds these in Phase 4, but they are not on the Phase 0 scope list. Decide before Phase 4:

- [ ] **Unsubscribe link** (`GET /api/unsubscribe`, Phase 4 #11, checked in Phase 8). Recommendation: keep it in v1, because it is part of consent handling.
- [ ] **Feedback form** (`POST /api/feedback`, Phase 4 #12). Recommendation: move it to later unless you want the research data from launch.
