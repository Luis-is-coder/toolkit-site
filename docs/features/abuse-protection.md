# Feature: rate limits, CAPTCHA and CSRF

- **Rate limits, per visitor address:** login 5 a minute, and 20 wrong passwords per account in 15 minutes from any address; signup 10 an hour; reset and resend requests 5 per 15 minutes together; confirming a reset 10 per 15 minutes; the whole API 300 a minute, and pages 300 a minute. Over the limit gives `429` with a `Retry-After` header.
- **CAPTCHA:** signup needs `captchaToken` from the Turnstile widget. The server checks it with Cloudflare. A missing or bad token gives `400`. If Cloudflare can't be reached, signup gives `503` and no account is made.
- **CSRF:** every `/api` request that isn't `GET`, `HEAD` or `OPTIONS` must have an `Origin` header equal to `SITE_URL`. Anything else gives `403`.
- **Why the `Origin` check and not a token:** browsers always send `Origin` on these requests and a page can't fake it. Together with `SameSite=Lax` cookies it needs no extra package, no token to pass around, and nothing for the forms to get wrong.
