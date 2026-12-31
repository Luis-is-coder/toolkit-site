# Feature: signup

- **`POST /api/auth/signup`** takes `name`, `email`, `password` and `marketingOptIn` (default `false`).
- **Rules:** name 1 to 100 characters; a valid email, saved trimmed and in lowercase; password 15 to 128 characters of any kind, and not on Have I Been Pwned's list of leaked passwords.
- **Success:** `201` with a "check your email" message. The user isn't logged in. A verification email is sent.
- **Errors:** `400` with a message per field; `409` if the email is taken, in any letter case.
- **Consent:** opting in saves the time and one `consent_events` row (`opt_in`, `signup`, policy version). Not opting in saves `false`, no time and no row.
- **Leaked passwords:** only the first 5 characters of the password's SHA-1 hash are sent. If the list can't be reached within 3 seconds, signup carries on and the problem is logged.
- **Security:** passwords are hashed with argon2id and are never returned or logged. The user and consent rows are saved together or not at all. A failed email doesn't undo the signup, because the user can ask for another.
