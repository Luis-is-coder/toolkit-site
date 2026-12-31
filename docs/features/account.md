# Feature: account and unsubscribe

- **`GET /api/me`** returns `user` (`name`, `email`, `emailVerified`, `marketingOptIn`). All `/api/me` routes give `401` when logged out.
- **`PATCH /api/me`** takes `marketingOptIn`. A real change saves the new state and one `consent_events` row (source `settings`). Sending the same value again changes nothing.
- **`GET /api/me/downloads`** returns the last 100 downloads: `title`, `version`, `downloadedAt`, and `slug` if the toolkit is still published.
- **`DELETE /api/me`** needs `confirm` to be `DELETE`. It erases name, email and password hash, turns marketing off, deletes tokens, ends every session and returns `204`. The person can sign up again with the same email.
- **`GET /api/unsubscribe?token=...`** works without login. It turns marketing off and adds an `opt_out` row (source `unsubscribe_link`). Opening it again still gives `200` but adds nothing. A changed token gives `400`.
- **Unsubscribe tokens** are signed with `SESSION_SECRET` and never expire, because old emails must keep working. Changing that secret breaks them.
- **`npm run db:cleanup`**, run weekly, removes accounts unverified for 7 days, accounts deleted 21 days ago, and expired tokens and sessions. 21 days plus a weekly run keeps the promise of "within 30 days".
- **Not built:** the feedback form (row 12), which is in `docs/later.md`.
