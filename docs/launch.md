# Launch runbook (S4.1 to S4.4)

Do the parts in order. Don't launch before the legal clearance mentioned in [later.md](later.md) is in writing.

## 1. Set up production

Follow "Deploy staging" in [hosting.md](hosting.md) again, with a separate Neon project, bucket, Turnstile widget, Resend key and `SESSION_SECRET`. Then:

1. **Domain:** add it in Render under **Settings → Custom Domains**, and create the DNS records it shows. Set `SITE_URL` to `https://` plus your domain. The site sends the HSTS header itself.
2. **Email DNS:** in Resend, add your domain and create the SPF and DKIM records it shows. Then add a DMARC record: name `_dmarc`, type TXT, value `v=DMARC1; p=none; rua=mailto:<your address>`. After two weeks without problems, change `p=none` to `p=quarantine`.
3. **Uptime monitor:** check `https://<domain>/healthz` every 5 minutes. Pause the service once to see that the alert arrives.
4. **Backups:** add the two secrets described in the `toolkit-packs` README, run **Nightly backup** by hand, then do the restore drill.
5. **Weekly clean-up:** add the secret `CLEANUP_DATABASE_URL` to this repo and run **Weekly clean-up** by hand once.
6. **Error tracker:** see the note at the end.

## 2. Check staging

Run Phase 8 of the workflow doc on staging. Automated tests already cover most of it, so spend your time on what they can't see:

- [ ] A real verification email arrives, and not in spam
- [ ] A download link stops working after 5 minutes
- [ ] Every zip opens, and its hash matches the page
- [ ] Six wrong logins on one device don't block another device
- [ ] securityheaders.com gives an A
- [ ] The site works on your own phone
- [ ] Rolling back works: in Render, choose an earlier deploy and **Rollback**

## 3. Launch night

1. Merge to `main`. Wait for green CI.
2. Run **Nightly backup** by hand.
3. Deploy production in Render. Migrations run in the build step, and a failed one stops the deploy.
4. In `toolkit-packs`, publish each toolkit to staging, then to production: `npm run pack <slug>`, then `npm run pack <slug> -- --prod`.
5. Commit the new pictures in `public/screenshots` and deploy again.
6. **Smoke test:** `/healthz` is ok, the home page shows 7 stocked categories, and one test account can sign up, verify, download one toolkit and be deleted.
7. Watch the logs and the monitor for an hour. Then announce it.

## 4. When to roll back

Roll back at once if signup, login or downloads fail for everyone, if any page shows data of another user, or if errors keep coming for 10 minutes. Fix smaller things forward.

1. In Render, choose the last good deploy and **Rollback**. That's enough for most problems, because migrations must work with the previous code.
2. Undo a migration only if it caused the problem: `npm run db:rollback`, with production's `DATABASE_URL` set in that terminal only. Make a backup first, because it can delete data.
3. If data was lost, restore into a **new** Neon project, check it, then change `DATABASE_URL`.
4. If a secret leaked, replace it at the provider first and investigate afterwards.

## Error tracker

Not built. Sentry needs an account and a new package (`@sentry/node`, MIT). Until then, errors are in Render's logs with a request ID. If you add it, turn off sending of cookies, request bodies and query strings, and add Sentry to the Privacy Policy.
