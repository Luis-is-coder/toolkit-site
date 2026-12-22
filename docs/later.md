# Later (out of v1 scope)

Everything not in [scope.md](scope.md) goes here. Nothing on this list gets built in v1.
To add something: write one line with the reason it came up. Don't start building it.

## Blocked until the Student's Pass question is settled

None of these can happen until there is a written MOM/ICA answer and your aunt's business is registered. That business, not you, owns the payment account, the domain and the database.

- Paid toolkits and Pro bundles. The schema already has `is_free` and `price_cents`, and they stay unused.
- Hosted checkout through HitPay or Stripe. This includes webhook signature checks, duplicate-event protection, and `user_access.source = stripe / hitpay`.
- Sandbox purchase tests: success, failure, cancel, duplicate webhook, refund
- Ads, donation buttons, sponsorships, affiliate links
- Paid newsletter
- Moving the site and data to the new operator, with an email to existing users first

## Product ideas

- Admin UI for uploading or editing toolkits. v1 uses the upload script only.
- More than one toolkit per category at launch
- Feedback form ("what would save you time next?"), unless it is pulled into v1 (see the open questions in scope.md)
- Marketing or newsletter emails to opted-in users
- Public download counts or popularity sorting
- Search across toolkits
- User profiles or social features (comments, ratings)
- Tracking analytics. These would need a cookie banner.

## Ops, after launch (Phase 9)

- Weekly: review errors, check unique downloaders and feedback, clean up unverified and deleted accounts
- Monthly: re-verify toolkits in CI, apply Dependabot updates, repeat the restore drill
- Toolkit version updates (v1.1+) through `toolkit_versions`
