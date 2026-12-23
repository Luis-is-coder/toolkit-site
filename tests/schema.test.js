const { createScratchDb } = require('./helpers/scratch-db');

// Postgres error codes
const NOT_NULL = '23502';
const FOREIGN_KEY = '23503';
const UNIQUE = '23505';
const CHECK = '23514';

jest.setTimeout(30_000);

let db;

beforeAll(async () => {
  db = await createScratchDb();
  db.npmRun('db:migrate');
});

afterAll(() => db?.drop());

const query = (text, params) => db.client.query(text, params);

// Table and column names here come from this file only, never from input.
async function insert(table, row) {
  const columns = Object.keys(row);
  const { rows } = await query(
    `INSERT INTO ${table} (${columns.join(', ')})
     VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
    Object.values(row),
  );
  return rows[0];
}

const HASH = 'a'.repeat(64);
const IN_AN_HOUR = () => new Date(Date.now() + 3_600_000);

// Each helper inserts a valid row; tests override one thing to break it.
const addUser = (row) =>
  insert('users', {
    name: 'Ada',
    email: 'ada@example.com',
    password_hash: 'hash',
    ...row,
  });
const addCategory = (row) =>
  insert('categories', {
    slug: 'test-category',
    title: 'Test',
    description: 'Test',
    ...row,
  });
const addToolkit = async (row) =>
  insert('toolkits', {
    category_id: row?.category_id ?? (await addCategory()).id,
    slug: 'pg-seed',
    title: 'Seed',
    summary: 'Seed data',
    ...row,
  });
const addVersion = async (row) =>
  insert('toolkit_versions', {
    toolkit_id: row?.toolkit_id ?? (await addToolkit()).id,
    version: '1.0',
    file_path: 'pg-seed/1.0.zip',
    sha256: HASH,
    size_bytes: 1024,
    tested_with: 'Node 24 / Postgres 17',
    tested_at: new Date(),
    readme_md: '# Seed',
    file_tree: 'README.md',
    screenshot_path: 'pg-seed/1.0.png',
    ...row,
  });
const addConsent = async (row) =>
  insert('consent_events', {
    user_id: row?.user_id ?? (await addUser()).id,
    action: 'opt_in',
    source: 'signup',
    policy_version: '1.0',
    ...row,
  });
const addToken = async (row) =>
  insert('auth_tokens', {
    user_id: row?.user_id ?? (await addUser()).id,
    purpose: 'verify_email',
    token_hash: HASH,
    expires_at: IN_AN_HOUR(),
    ...row,
  });

const add = {
  users: addUser,
  categories: addCategory,
  toolkits: addToolkit,
  toolkit_versions: addVersion,
  consent_events: addConsent,
  auth_tokens: addToken,
};

const count = async (table) =>
  (await query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

describe('structure', () => {
  // "!" means NOT NULL
  const COLUMNS = {
    users:
      'id integer!, name text, email text, password_hash text, email_verified_at timestamptz, marketing_opt_in boolean!, marketing_opt_in_at timestamptz, deleted_at timestamptz, created_at timestamptz!, updated_at timestamptz!',
    consent_events:
      'id integer!, user_id integer!, action text!, source text!, policy_version text!, created_at timestamptz!',
    auth_tokens:
      'id integer!, user_id integer!, purpose text!, token_hash text!, expires_at timestamptz!, used_at timestamptz, created_at timestamptz!',
    sessions: 'sid varchar!, sess json!, expire timestamp!',
    categories:
      'id integer!, slug text!, title text!, description text!, sort_order integer!',
    toolkits:
      'id integer!, category_id integer!, slug text!, title text!, summary text!, is_free boolean!, price_cents integer!, is_published boolean!, created_at timestamptz!, updated_at timestamptz!',
    toolkit_versions:
      'id integer!, toolkit_id integer!, version text!, file_path text!, sha256 text!, size_bytes integer!, tested_with text!, tested_at timestamptz!, changelog text!, readme_md text!, file_tree text!, screenshot_path text!, is_current boolean!, created_at timestamptz!',
    user_access:
      'id integer!, user_id integer!, toolkit_id integer!, granted_at timestamptz!, source text!',
    download_events:
      'id integer!, user_id integer, toolkit_version_id integer!, created_at timestamptz!',
  };
  const TYPES = { int4: 'integer', bool: 'boolean' };

  test.each(Object.entries(COLUMNS))('%s columns', async (table, expected) => {
    const { rows } = await query(
      `SELECT column_name, udt_name, is_nullable FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1`,
      [table],
    );
    const actual = rows.map(
      (c) =>
        `${c.column_name} ${TYPES[c.udt_name] ?? c.udt_name}${c.is_nullable === 'NO' ? '!' : ''}`,
    );
    expect(actual.sort()).toEqual(expected.split(', ').sort());
  });

  test('there are no other tables', async () => {
    const { rows } = await query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'`,
    );
    expect(rows.map((r) => r.table_name).sort()).toEqual(
      [...Object.keys(COLUMNS), 'pgmigrations'].sort(),
    );
  });

  test('foreign keys have the agreed ON DELETE behaviour', async () => {
    const { rows } = await query(
      `SELECT c.conrelid::regclass || '.' || a.attname AS fk, c.confdeltype AS rule
       FROM pg_constraint c
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
       WHERE c.contype = 'f'`,
    );
    // c = CASCADE, n = SET NULL, r = RESTRICT
    expect(Object.fromEntries(rows.map((r) => [r.fk, r.rule]))).toEqual({
      'consent_events.user_id': 'c',
      'auth_tokens.user_id': 'c',
      'user_access.user_id': 'c',
      'user_access.toolkit_id': 'r',
      'download_events.user_id': 'n',
      'download_events.toolkit_version_id': 'r',
      'toolkits.category_id': 'r',
      'toolkit_versions.toolkit_id': 'r',
    });
  });

  test('foreign keys and session lookups are indexed', async () => {
    const { rows } = await query(
      `SELECT tablename || ' ' || indexdef AS def FROM pg_indexes
       WHERE schemaname = 'public' AND indexdef NOT LIKE '% WHERE %'`,
    );
    const indexed = (table, column) =>
      rows.some(
        ({ def }) => def.startsWith(`${table} `) && def.includes(`(${column}`),
      );
    const missing = [
      ['consent_events', 'user_id'],
      ['auth_tokens', 'user_id'],
      ['user_access', 'user_id'],
      ['user_access', 'toolkit_id'],
      ['download_events', 'user_id'],
      ['download_events', 'toolkit_version_id'],
      ['toolkits', 'category_id'],
      ['toolkit_versions', 'toolkit_id'],
      ['sessions', 'expire'],
      ['sessions', `((sess ->> 'userId'`],
    ].filter(([table, column]) => !indexed(table, column));
    expect(missing).toEqual([]);
  });
});

describe('rules', () => {
  // Undo each test's rows, so tests can't affect each other.
  beforeEach(() => query('BEGIN'));
  afterEach(() => query('ROLLBACK'));

  test('defaults are safe', async () => {
    expect(await addUser()).toMatchObject({
      email_verified_at: null,
      marketing_opt_in: false,
      marketing_opt_in_at: null,
      deleted_at: null,
      created_at: expect.any(Date),
    });
    const version = await addVersion();
    expect(version).toMatchObject({ is_current: false, changelog: '' });
    const { rows } = await query('SELECT * FROM toolkits');
    expect(rows[0]).toMatchObject({
      is_free: true,
      price_cents: 0,
      is_published: false,
    });
  });

  test.each([
    ['users', 'an uppercase email', { email: 'Ada@example.com' }, CHECK],
    [
      'users',
      'an email over 254 characters',
      { email: 'a'.repeat(255) },
      CHECK,
    ],
    ['users', 'an empty name', { name: '' }, CHECK],
    ['users', 'a name over 100 characters', { name: 'a'.repeat(101) }, CHECK],
    ['users', 'an active user without an email', { email: null }, CHECK],
    [
      'users',
      'an active user without a password',
      { password_hash: null },
      CHECK,
    ],
    [
      'users',
      'a deleted user with personal data',
      { deleted_at: new Date() },
      CHECK,
    ],
    ['users', 'an opt-in without a time', { marketing_opt_in: true }, CHECK],
    [
      'users',
      'an opt-in time without an opt-in',
      { marketing_opt_in_at: new Date() },
      CHECK,
    ],
    ['consent_events', 'an unknown action', { action: 'maybe' }, CHECK],
    ['consent_events', 'an unknown source', { source: 'phone' }, CHECK],
    [
      'consent_events',
      'an empty policy version',
      { policy_version: '' },
      CHECK,
    ],
    ['consent_events', 'an unknown user', { user_id: 999999 }, FOREIGN_KEY],
    ['auth_tokens', 'an unknown purpose', { purpose: 'login' }, CHECK],
    [
      'auth_tokens',
      'a token that is not hashed',
      { token_hash: 'plain' },
      CHECK,
    ],
    [
      'auth_tokens',
      'an expiry in the past',
      { expires_at: new Date(0) },
      CHECK,
    ],
    ['categories', 'a bad slug', { slug: 'Bad Slug' }, CHECK],
    ['categories', 'an empty title', { title: '' }, CHECK],
    ['toolkits', 'a bad slug', { slug: '-bad' }, CHECK],
    ['toolkits', 'an empty title', { title: '' }, CHECK],
    ['toolkits', 'a free toolkit with a price', { price_cents: 500 }, CHECK],
    [
      'toolkits',
      'a negative price',
      { is_free: false, price_cents: -1 },
      CHECK,
    ],
    [
      'toolkit_versions',
      'a version starting with v',
      { version: 'v1.0' },
      CHECK,
    ],
    ['toolkit_versions', 'a bad checksum', { sha256: 'abc' }, CHECK],
    ['toolkit_versions', 'an empty file', { size_bytes: 0 }, CHECK],
    ['toolkit_versions', 'a missing file path', { file_path: null }, NOT_NULL],
  ])('%s rejects %s', async (table, _name, row, code) => {
    await expect(add[table](row)).rejects.toMatchObject({ code });
  });

  test('emails are unique', async () => {
    await addUser();
    await expect(addUser()).rejects.toMatchObject({ code: UNIQUE });
  });

  test('token hashes are unique', async () => {
    const { user_id } = await addToken();
    await expect(
      insert('auth_tokens', {
        user_id,
        purpose: 'reset_password',
        token_hash: HASH,
        expires_at: IN_AN_HOUR(),
      }),
    ).rejects.toMatchObject({ code: UNIQUE });
  });

  test('category slugs are unique', async () => {
    await addCategory();
    await expect(addCategory()).rejects.toMatchObject({ code: UNIQUE });
  });

  test('toolkit slugs are unique', async () => {
    const { category_id } = await addToolkit();
    await expect(addToolkit({ category_id })).rejects.toMatchObject({
      code: UNIQUE,
    });
  });

  test.each([
    ['the same version twice', { version: '1.0', file_path: 'other.zip' }],
    ['the same file twice', { version: '1.1' }],
    [
      'two current versions',
      { version: '1.1', file_path: 'other.zip', is_current: true },
    ],
  ])('a toolkit cannot have %s', async (_name, row) => {
    const { toolkit_id } = await addVersion({ is_current: true });
    await expect(addVersion({ toolkit_id, ...row })).rejects.toMatchObject({
      code: UNIQUE,
    });
  });

  test('a toolkit can have several versions with one current', async () => {
    const { toolkit_id } = await addVersion({ is_current: true });
    await addVersion({ toolkit_id, version: '1.0.1', file_path: 'b.zip' });
    await addVersion({ toolkit_id, version: '1.1', file_path: 'c.zip' });
    expect(await count('toolkit_versions')).toBe(3);
  });

  test('a user gets one access row per toolkit, from free_signup', async () => {
    const row = {
      user_id: (await addUser()).id,
      toolkit_id: (await addToolkit()).id,
    };
    expect(await insert('user_access', row)).toMatchObject({
      source: 'free_signup',
    });
    await expect(insert('user_access', row)).rejects.toMatchObject({
      code: UNIQUE,
    });
  });

  test('paid access sources are blocked in v1', async () => {
    const row = {
      user_id: (await addUser()).id,
      toolkit_id: (await addToolkit()).id,
      source: 'stripe',
    };
    await expect(insert('user_access', row)).rejects.toMatchObject({
      code: CHECK,
    });
  });

  test('an erased account frees its email', async () => {
    const { id } = await addUser();
    await query(
      `UPDATE users SET deleted_at = now(), name = NULL, email = NULL,
       password_hash = NULL WHERE id = $1`,
      [id],
    );
    await expect(addUser()).resolves.toMatchObject({
      email: 'ada@example.com',
    });
  });

  test('deleting a user removes their data but keeps the download', async () => {
    const user_id = (await addUser()).id;
    const version = await addVersion();
    await addConsent({ user_id });
    await addToken({ user_id });
    await insert('user_access', { user_id, toolkit_id: version.toolkit_id });
    await insert('download_events', {
      user_id,
      toolkit_version_id: version.id,
    });

    await query('DELETE FROM users WHERE id = $1', [user_id]);

    expect(await count('consent_events')).toBe(0);
    expect(await count('auth_tokens')).toBe(0);
    expect(await count('user_access')).toBe(0);
    const { rows } = await query('SELECT user_id FROM download_events');
    expect(rows).toEqual([{ user_id: null }]);
  });

  test.each(['users', 'toolkits'])(
    '%s.updated_at changes on update',
    async (table) => {
      const old = new Date('2020-01-01');
      const { id } = await add[table]({ updated_at: old });
      const { rows } = await query(
        `UPDATE ${table} SET created_at = created_at WHERE id = $1
         RETURNING updated_at`,
        [id],
      );
      expect(rows[0].updated_at.getTime()).toBeGreaterThan(old.getTime());
    },
  );

  test('a category with toolkits cannot be deleted', async () => {
    const { category_id } = await addToolkit();
    await expect(
      query('DELETE FROM categories WHERE id = $1', [category_id]),
    ).rejects.toMatchObject({ code: FOREIGN_KEY });
  });
});

describe('migrations', () => {
  test('add the 7 categories in order', async () => {
    const { rows } = await query(
      'SELECT slug FROM categories ORDER BY sort_order',
    );
    expect(rows.map((r) => r.slug)).toEqual([
      'ai-agent-packs',
      'database-seeds',
      'devops-configs',
      'test-suites',
      'email-and-error-pages',
      'checklists-and-playbooks',
      'utility-modules',
    ]);
  });

  test('roll back to nothing, then apply again', async () => {
    const leftovers = async () => {
      const { rows } = await query(
        `SELECT relname AS name FROM pg_class
         WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
         UNION ALL
         SELECT proname FROM pg_proc
         WHERE pronamespace = 'public'::regnamespace`,
      );
      return rows.map((r) => r.name);
    };
    expect(await leftovers()).toContain('users');

    db.npmRun('db:rollback -- 2');
    expect(await leftovers()).toEqual(['pgmigrations']);

    db.npmRun('db:migrate');
    expect(await count('categories')).toBe(7);
  });
});
