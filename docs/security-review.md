# Security review of the backend (S2.5)

Done on 27 December 2026, over all routes, middleware, services and the database wrapper, against the OWASP Top 10. It was done by the same AI that wrote the code, so a second reviewer is still worth it.

## Findings

| # | Severity | Finding | Where | Result |
| --- | --- | --- | --- | --- |
| 1 | High | Every request extended the session on the server. A stolen cookie worked for as long as someone kept using it | `src/middleware/session.js` | Fixed, tested |
| 2 | Medium | Login was limited per address only, so many addresses could guess one password | `src/middleware/rate-limit.js` | Fixed, tested |
| 3 | Low | Pages that read the database had no rate limit | `src/app.js` | Fixed, tested |
| 4 | Low | With the database down, requests waited forever | `src/db.js` | Fixed |
| 5 | Low | Signup says when an email is already registered | `src/services/account-service.js` | Accepted. The checklist asks for a friendly error, and CAPTCHA and a limit of 10 an hour slow down probing |
| 6 | Low | Passwords need 10 characters. OWASP advises 15 without a second factor | `src/routes/auth.js` | Fixed, tested: 15 characters, and leaked passwords are refused |
| 7 | Low | 20 wrong guesses block an account's login for up to 15 minutes, so someone could annoy a user | `src/middleware/rate-limit.js` | Accepted. Open sessions keep working |
| 8 | Info | Rate limits reset on restart and aren't shared between servers | `src/middleware/rate-limit.js` | Accepted for one server |
| 9 | Info | 18 moderate `npm audit` reports in Jest's own packages | `package-lock.json` | Not in production. `npm audit --omit=dev` finds nothing |

## Checked, no problem found

- **Injection:** every query uses parameters, and none is built from strings.
- **Access control:** `/api/me` routes use the ID in the session only. No route takes a user ID.
- **Login:** Argon2id, a new session ID each time, and the same message and work for unknown emails.
- **Tokens:** 256 random bits, stored as hashes, used once in a single SQL statement.
- **CSRF:** exact `Origin` match on every request that changes something.
- **Data exposure:** no `SELECT *` in the app. `file_path` leaves only as a 5-minute signed link. Logs hold no emails, tokens or query strings.
- **Headers:** a strict content security policy, HSTS, `nosniff` and no framing.
- **Test-only code:** the local storage stand-in and printed emails can't run with `NODE_ENV=production`.
