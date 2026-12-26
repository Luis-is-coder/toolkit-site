# Hosting

Free-tier limits read from each provider's own pages on 2026-12-27. Check them again before signing up.

## Recommended setup

| Part | Choice | Why |
| --- | --- | --- |
| App | Render, Singapore | Runs plain Node, reads `render.yaml`, no code changes needed |
| Database | Neon, Singapore | Free database doesn't expire; same region as the app |
| Files | Cloudflare R2 | No charge for downloads; signed URLs; same account as Turnstile |
| Email | Resend | One `fetch` call, 100 emails a day |

**The catch:** Render's free service sleeps after 15 minutes without traffic, and waking takes about a minute. An uptime check every 5 minutes on `/healthz` keeps it awake and stays within the 750 free hours, as long as only one service runs all month. Staging and production together would go over, so leave staging asleep.

## App host

| | Render | Google Cloud Run | Koyeb |
| --- | --- | --- | --- |
| Free size | 0.1 CPU, 512 MB | 180,000 vCPU-seconds, 360,000 GiB-seconds, 2 million requests a month | 0.1 vCPU, 512 MB |
| Sleep | After 15 minutes; about 1 minute to wake | Scales to zero | After 1 hour |
| Singapore | Yes | Listed; confirm the free tier applies | Not confirmed |
| Watch out | 750 hours a month per workspace | Needs a billing account and a container | Third-party reports say new free sign-ups ended in 2026 |

## Postgres

| | Neon | Supabase | Render Postgres |
| --- | --- | --- | --- |
| Storage | 1 GB per project | 500 MB per project | 1 GB |
| Expiry or pause | Sleeps after 5 minutes, wakes by itself | Paused after 1 week without use | **Expires after 30 days** |
| Compute | 100 CU-hours a month | Shared | Shared |
| Connections | 112 direct; pooled address allows more | Not checked | Not checked |
| Transfer | 5 GB a month | 5 GB a month | Not checked |
| Backups | 6-hour restore window | None | Not checked |
| Singapore | Yes | Not checked | Yes |

An uptime check doesn't wake Neon, because `/healthz` doesn't use the database.

## File storage

| | Cloudflare R2 | Backblaze B2 | Supabase Storage |
| --- | --- | --- | --- |
| Free storage | 10 GB | 10 GB | 1 GB |
| Downloads | Free | Free up to 3 times what's stored | 5 GB a month |
| Requests | 1 million writes, 10 million reads a month | Not checked | Not checked |
| Watch out | May ask for a card. Signed URLs only work on the `r2.cloudflarestorage.com` address | | Paused with the project; 50 MB per file |

Bucket settings: private, no public address, and an API token limited to that one bucket. The site needs read access; the pack script needs write access, so give it its own token. CORS isn't needed, because downloads are plain links and not `fetch` calls.

## Email

| | Resend | Brevo | MailerSend |
| --- | --- | --- | --- |
| Free sending | 100 a day, 3,000 a month | 300 a day | Check the pricing page |
| Domains | 1 | Not checked | 1 |

100 emails a day is about 90 signups. All three need a domain you own.

## Deploy staging

1. **Neon:** create a project in Singapore with Postgres 17. Copy the **direct** connection string (not the pooled one), because migrations need it.
2. **R2:** create a private bucket `toolkit-site-staging` and a read-only token for it. The endpoint is `https://<account id>.r2.cloudflarestorage.com`.
3. **Turnstile:** add a widget for the staging address. Note the site key and secret key.
4. **Resend:** verify your domain and create an API key.
5. **Render:** choose **New → Blueprint** and pick this repo. It reads `render.yaml` and asks for each secret. Use a new `SESSION_SECRET`:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
6. Open `/healthz` on the new address. It should show `{"status":"ok"}`.
7. **Check the visitor address:** try 6 wrong logins on your phone's mobile data, then log in from your PC. If the PC is blocked too, change `TRUST_PROXY_HOPS`.

Migrations run in the build step, before the new version goes live. So write each migration to work with the previous version of the code too.

Production is the same with a separate database, bucket, token and secrets.
