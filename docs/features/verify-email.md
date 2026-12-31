# Feature: email verification

- **The email** links to the `/verify-email?token=...` page, which calls the API. Mail scanners that open links without running scripts can't use the token up.
- **`GET /api/auth/verify?token=...`** returns `200` and marks the email verified.
- **Errors:** an expired, used, fake or missing token gets the same `400`.
- **`POST /api/auth/resend-verification`** takes `email` and always returns the same `200`, whether or not the account exists. Without it, a user whose link expired would be locked out for good. A new link cancels the old ones.
- **Tokens:** 32 random bytes, valid for 60 minutes, single use. Only the SHA-256 hash is stored.
- **Security:** tokens are never logged. Using a token and verifying the user happen in one statement, so two clicks at once can't both succeed.
