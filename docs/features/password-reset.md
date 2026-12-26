# Feature: password reset

- **`POST /api/auth/password-reset`** takes `email` and always returns the same `200`, whether or not the account exists. It answers before looking the account up, so timing gives nothing away.
- **The email** links to `/reset-password?token=...`. The token lasts 30 minutes, works once, and is stored only as a hash. A new request cancels the old link.
- **`POST /api/auth/password-reset/confirm`** takes `token` and `password` (same rules as signup) and returns `200`.
- **Errors:** an expired, used or fake token gives the same `400`. A weak password gives `400` and doesn't use up the token.
- **Security:** a successful reset ends every session of that user, so someone who had the old password is logged out. The user must log in again.
