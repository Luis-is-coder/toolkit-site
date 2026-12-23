-- Creates every v1 table. The reasons behind each rule are in docs/schema.md.

-- Up Migration

CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$;

CREATE TABLE users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text CHECK (char_length(name) BETWEEN 1 AND 100),
  email text UNIQUE
    CHECK (email = lower(email))
    CHECK (char_length(email) <= 254),
  password_hash text,
  email_verified_at timestamptz,
  marketing_opt_in boolean NOT NULL DEFAULT false,
  marketing_opt_in_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- An active user has all personal data; a deleted one has none.
  CONSTRAINT users_active_or_erased CHECK (
    (deleted_at IS NULL
      AND name IS NOT NULL
      AND email IS NOT NULL
      AND password_hash IS NOT NULL)
    OR (deleted_at IS NOT NULL
      AND name IS NULL
      AND email IS NULL
      AND password_hash IS NULL)
  ),
  CONSTRAINT users_opt_in_time_matches CHECK (
    marketing_opt_in = (marketing_opt_in_at IS NOT NULL)
  )
);

CREATE TRIGGER users_set_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE consent_events (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('opt_in', 'opt_out')),
  source text NOT NULL
    CHECK (source IN ('signup', 'settings', 'unsubscribe_link')),
  policy_version text NOT NULL CHECK (policy_version <> ''),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX consent_events_user_id_idx ON consent_events (user_id);

CREATE TABLE auth_tokens (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT auth_tokens_expires_after_created CHECK (expires_at > created_at)
);

CREATE INDEX auth_tokens_user_id_idx ON auth_tokens (user_id);

-- Column names and types are set by connect-pg-simple.
CREATE TABLE sessions (
  sid varchar PRIMARY KEY,
  sess json NOT NULL,
  expire timestamp(6) NOT NULL
);

CREATE INDEX sessions_expire_idx ON sessions (expire);
CREATE INDEX sessions_user_id_idx ON sessions ((sess ->> 'userId'));

CREATE TABLE categories (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (title <> ''),
  description text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE toolkits (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id integer NOT NULL REFERENCES categories (id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (title <> ''),
  summary text NOT NULL,
  is_free boolean NOT NULL DEFAULT true,
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT toolkits_free_has_no_price CHECK (NOT is_free OR price_cents = 0)
);

CREATE INDEX toolkits_category_id_idx ON toolkits (category_id);

CREATE TRIGGER toolkits_set_updated_at
BEFORE UPDATE ON toolkits
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE toolkit_versions (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  toolkit_id integer NOT NULL REFERENCES toolkits (id) ON DELETE RESTRICT,
  version text NOT NULL CHECK (version ~ '^[0-9]+\.[0-9]+(\.[0-9]+)?$'),
  -- Never send file_path to a client.
  file_path text NOT NULL UNIQUE,
  sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  tested_with text NOT NULL,
  tested_at timestamptz NOT NULL,
  changelog text NOT NULL DEFAULT '',
  readme_md text NOT NULL,
  file_tree text NOT NULL,
  screenshot_path text NOT NULL,
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (toolkit_id, version)
);

-- At most one current version per toolkit.
CREATE UNIQUE INDEX toolkit_versions_one_current_idx
ON toolkit_versions (toolkit_id) WHERE is_current;

CREATE TABLE user_access (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  toolkit_id integer NOT NULL REFERENCES toolkits (id) ON DELETE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT now(),
  source text NOT NULL DEFAULT 'free_signup' CHECK (source IN ('free_signup')),
  UNIQUE (user_id, toolkit_id)
);

CREATE INDEX user_access_toolkit_id_idx ON user_access (toolkit_id);

CREATE TABLE download_events (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- NULL means the user was deleted.
  user_id integer REFERENCES users (id) ON DELETE SET NULL,
  toolkit_version_id integer NOT NULL
    REFERENCES toolkit_versions (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX download_events_user_id_idx ON download_events (user_id);
CREATE INDEX download_events_toolkit_version_id_idx
ON download_events (toolkit_version_id);

-- Down Migration

DROP TABLE download_events;
DROP TABLE user_access;
DROP TABLE toolkit_versions;
DROP TABLE toolkits;
DROP TABLE categories;
DROP TABLE sessions;
DROP TABLE auth_tokens;
DROP TABLE consent_events;
DROP TABLE users;
DROP FUNCTION set_updated_at();
