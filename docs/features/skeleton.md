# Feature: app skeleton

- **Does:** starts an Express app with safe defaults for every later feature.
- **Config:** `src/config.js` reads every environment variable once. A missing one stops startup with an error that names it, never its value.
- **`GET /healthz`** returns `200 {"status":"ok"}`. It doesn't touch the database, so an uptime check can't use up connections.
- **Limits:** JSON bodies over 20 KB get `413`. Invalid JSON gets `400`.
- **Unknown route:** `404` with a JSON error.
- **Error shape:** `{"error":{"message","requestId","fields"?}}`. `fields` maps an input name to its problem.
- **Security:** `helmet` headers and no `X-Powered-By`. Unexpected errors are logged with a request ID, and the client gets only a generic message: no stack trace, SQL or values.
