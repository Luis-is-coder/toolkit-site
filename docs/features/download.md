# Feature: gated download

- **`POST /api/toolkits/:slug/download`** returns `200` with `url` and `expiresIn` (300 seconds). The page then opens the URL.
- **Errors, checked in this order:** logged out `401`; email not verified `403`; unknown, unpublished or versionless toolkit `404`. None of these records a download. More than 20 a minute gives `429`.
- **Success** adds one `download_events` row for the current version, and one `user_access` row the first time.
- **Security:** the URL is signed for one file and one `GET`, and stops working after 5 minutes. It is never logged. This is the only route that returns a file link.
- **Local development:** with `STORAGE_ENDPOINT=http://localhost:3000/dev-storage`, the app itself plays the storage provider, using files in `.dev-storage/`. It checks signatures and expiry the same way. It doesn't exist in production.
