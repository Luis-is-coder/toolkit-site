# Database schema

Source: *Developer Toolkit Site — AI Build Workflow v2*, Phase 3. Built by migrations `001_init` and `002_seed_categories`.
Status: agreed on 2026-12-23. Change it only through a new migration, and update this file with it.

## Decisions

1. **Download history outlives the user.** When a user is fully deleted, `download_events.user_id` becomes NULL. Total downloads stay right, but those rows no longer count towards unique downloaders. Consent events are deleted with the user.
2. **Personal data is erased straight away** on "Delete my account". Name, email and password hash become NULL at once, and the empty row is removed within 30 days. The person can sign up again with the same email. Deletion can't be undone.
3. **Toolkit page content lives in `toolkit_versions`**: `readme_md`, `file_tree` and `screenshot_path`, filled in by the upload script.
4. **The 7 categories are added by a second migration**, `002_seed_categories`, so every environment has the same rows.

## Conventions

- `id` is `integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY`. Not `bigint`, because `pg` returns `bigint` as a string.
- Times are `timestamptz`. The one exception is `sessions.expire`, which its library defines.
- Text is `text` with `CHECK` limits, not `varchar(n)`.
- "Set by trigger" means a small trigger sets `updated_at` on every update, so the code can't forget.

## Tables

### `users`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `name` | text | see below | | 1 to 100 characters |
| `email` | text | see below | | UNIQUE; `email = lower(email)`; at most 254 characters |
| `password_hash` | text | see below | | |
| `email_verified_at` | timestamptz | NULL | | NULL means unverified, so no downloads |
| `marketing_opt_in` | boolean | NOT NULL | `false` | |
| `marketing_opt_in_at` | timestamptz | NULL | | |
| `deleted_at` | timestamptz | NULL | | NULL means active |
| `created_at` | timestamptz | NOT NULL | `now()` | |
| `updated_at` | timestamptz | NOT NULL | `now()` | Set by trigger |

Table checks:

- **Active or erased:** if `deleted_at` is NULL, then `name`, `email` and `password_hash` must all be set. If it isn't, all three must be NULL.
- **Opt-in time matches:** `marketing_opt_in = (marketing_opt_in_at IS NOT NULL)`. Opting out clears the time; the history stays in `consent_events`.

### `consent_events`

One row for every consent change. Rows are only added, never updated.

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `user_id` | integer | NOT NULL | | FK `users(id)` ON DELETE CASCADE |
| `action` | text | NOT NULL | | `opt_in`, `opt_out` |
| `source` | text | NOT NULL | | `signup`, `settings`, `unsubscribe_link` |
| `policy_version` | text | NOT NULL | | Not empty |
| `created_at` | timestamptz | NOT NULL | `now()` | |

Index: `(user_id)`

### `auth_tokens`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `user_id` | integer | NOT NULL | | FK `users(id)` ON DELETE CASCADE |
| `purpose` | text | NOT NULL | | `verify_email`, `reset_password` |
| `token_hash` | text | NOT NULL | | UNIQUE; SHA-256 as 64 lowercase hex characters. Never store the token itself |
| `expires_at` | timestamptz | NOT NULL | | Later than `created_at`. The code sets 30 to 60 minutes |
| `used_at` | timestamptz | NULL | | NULL means unused |
| `created_at` | timestamptz | NOT NULL | `now()` | Added; not in the workflow doc |

Index: `(user_id)`

### `sessions`

The layout comes from `connect-pg-simple` 10. Its default table name is `session`, so the code must set `tableName: 'sessions'`.

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `sid` | varchar | NOT NULL | | PK |
| `sess` | json | NOT NULL | | |
| `expire` | timestamp(6) | NOT NULL | | |

Indexes: `(expire)`, and `((sess ->> 'userId'))` to find all of one user's sessions.

There is no foreign key to `users`, so **password reset and account deletion must delete the user's sessions themselves**.

### `categories`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `slug` | text | NOT NULL | | UNIQUE; slug format |
| `title` | text | NOT NULL | | Not empty |
| `description` | text | NOT NULL | | |
| `sort_order` | integer | NOT NULL | `0` | |

Slug format: `^[a-z0-9]+(-[a-z0-9]+)*$`

Rows added by `002_seed_categories`:

| `sort_order` | `slug` | `title` | `description` |
| --- | --- | --- | --- |
| 1 | `ai-agent-packs` | AI Coding Agent Rule & Skill Packs | Rules files, skills and review prompts for AI coding agents. |
| 2 | `database-seeds` | Database Seed & Mock Data Packs | Ready-to-import SQL, JSON and CSV data with realistic relationships. |
| 3 | `devops-configs` | DevOps & CI/CD Config Packs | GitHub Actions workflows, Dockerfiles, Compose files and lint configs. |
| 4 | `test-suites` | Test Suites & API Collections | Jest templates, Postman and Bruno collections, and edge-case payloads. |
| 5 | `email-and-error-pages` | Responsive HTML Email & Error Page Kits | Transactional emails plus 404, 500 and maintenance pages. |
| 6 | `checklists-and-playbooks` | Developer Checklists & Playbooks | Practical checklists for security, webhooks, rate limits and backups. |
| 7 | `utility-modules` | Small Drop-In Utility Modules | Small, tested helpers you can copy straight into a project. |

### `toolkits`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `category_id` | integer | NOT NULL | | FK `categories(id)` ON DELETE RESTRICT |
| `slug` | text | NOT NULL | | UNIQUE; slug format |
| `title` | text | NOT NULL | | Not empty |
| `summary` | text | NOT NULL | | |
| `is_free` | boolean | NOT NULL | `true` | Unused in v1 |
| `price_cents` | integer | NOT NULL | `0` | `>= 0`; must be 0 when `is_free`. Unused in v1 |
| `is_published` | boolean | NOT NULL | `false` | |
| `created_at` | timestamptz | NOT NULL | `now()` | |
| `updated_at` | timestamptz | NOT NULL | `now()` | Set by trigger |

Index: `(category_id)`

A `CHECK` can't look at other tables, so the code must make sure a toolkit has a current version before publishing it.

### `toolkit_versions`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `toolkit_id` | integer | NOT NULL | | FK `toolkits(id)` ON DELETE RESTRICT |
| `version` | text | NOT NULL | | Like `1.0` or `1.0.2`, without the `v` |
| `file_path` | text | NOT NULL | | UNIQUE. **Never leaves the server** |
| `sha256` | text | NOT NULL | | 64 lowercase hex characters |
| `size_bytes` | integer | NOT NULL | | `> 0` |
| `tested_with` | text | NOT NULL | | For example `Node 24 / Postgres 17` |
| `tested_at` | timestamptz | NOT NULL | | |
| `changelog` | text | NOT NULL | `''` | |
| `readme_md` | text | NOT NULL | | README shown on the toolkit page |
| `file_tree` | text | NOT NULL | | Folder tree shown on the toolkit page |
| `screenshot_path` | text | NOT NULL | | Public proof image, not the private zip |
| `is_current` | boolean | NOT NULL | `false` | |
| `created_at` | timestamptz | NOT NULL | `now()` | Added; not in the workflow doc |

- UNIQUE `(toolkit_id, version)`, which also serves as the foreign key index
- UNIQUE `(toolkit_id) WHERE is_current`, so a toolkit has at most one current version

### `user_access`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `user_id` | integer | NOT NULL | | FK `users(id)` ON DELETE CASCADE |
| `toolkit_id` | integer | NOT NULL | | FK `toolkits(id)` ON DELETE RESTRICT |
| `granted_at` | timestamptz | NOT NULL | `now()` | |
| `source` | text | NOT NULL | `'free_signup'` | `free_signup` only. A later migration can add `stripe` and `hitpay` |

- UNIQUE `(user_id, toolkit_id)`, which also serves as the `user_id` index
- Index: `(toolkit_id)`

### `download_events`

| Column | Type | Null | Default | Constraints |
| --- | --- | --- | --- | --- |
| `id` | integer | NOT NULL | identity | PK |
| `user_id` | integer | NULL | | FK `users(id)` ON DELETE SET NULL. NULL means the user was deleted |
| `toolkit_version_id` | integer | NOT NULL | | FK `toolkit_versions(id)` ON DELETE RESTRICT |
| `created_at` | timestamptz | NOT NULL | `now()` | |

Indexes: `(user_id)`, `(toolkit_version_id)`

Download counts always come from this table. There is no `download_count` column, so the number can't drift.

## Deleting things

| Delete a... | Result |
| --- | --- |
| User | Consent events, tokens and access are deleted too. Downloads stay, without the user. Sessions must be deleted by the code |
| Category with toolkits | Blocked |
| Toolkit with versions or users | Blocked. Unpublish it instead |
| Version with downloads | Blocked. Make another version current instead |

## Left out

- **`feedback`**: the feedback form is in [later.md](later.md). A new migration can add the table when it's needed.
