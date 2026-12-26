const { spawnSync } = require('node:child_process');
const path = require('node:path');
const db = require('../src/db');
const { unsubscribeToken } = require('../src/services/consent-service');
const {
  PASSWORD,
  createClient,
  createUser,
  signupBody,
} = require('./helpers/client');
const { createCategory, createToolkit } = require('./helpers/fixtures');

const findId = async (email) =>
  (await db.query('SELECT id FROM users WHERE email = $1', [email])).rows[0]
    ?.id;
const eventsOf = async (id) =>
  (
    await db.query(
      'SELECT action, source FROM consent_events WHERE user_id = $1 ORDER BY id',
      [id],
    )
  ).rows.map((e) => `${e.action} ${e.source}`);
const optIn = async (client) =>
  (await client.get('/api/me')).body.user.marketingOptIn;

test('every /api/me route needs a login', async () => {
  const client = createClient();
  for (const res of [
    await client.get('/api/me'),
    await client.get('/api/me/downloads'),
    await client.patch('/api/me', { marketingOptIn: true }),
    await client.delete('/api/me', { confirm: 'DELETE' }),
  ]) {
    expect(res.status).toBe(401);
  }
});

describe('PATCH /api/me', () => {
  test('saves each real change with its proof', async () => {
    const { client, email } = await createUser();
    const id = await findId(email);
    for (const marketingOptIn of [true, true, false, false]) {
      const res = await client.patch('/api/me', { marketingOptIn });
      expect(res.status).toBe(200);
      expect(res.body.user.marketingOptIn).toBe(marketingOptIn);
    }
    expect(await eventsOf(id)).toEqual(['opt_in settings', 'opt_out settings']);
  });

  test('cannot change anything else', async () => {
    const { client, email } = await createUser({ verified: false });
    const bad = await client.patch('/api/me', { marketingOptIn: 'yes' });
    expect(bad.status).toBe(400);
    await client.patch('/api/me', {
      marketingOptIn: true,
      emailVerified: true,
      email: 'x@example.com',
    });
    const { user } = (await client.get('/api/me')).body;
    expect(user).toMatchObject({ email, emailVerified: false });
  });
});

test('GET /api/me/downloads lists only my downloads', async () => {
  const toolkit = await createToolkit({ category: await createCategory() });
  const mine = await createUser();
  const other = await createUser();
  await mine.client.post(`/api/toolkits/${toolkit.slug}/download`);

  const res = await mine.client.get('/api/me/downloads');
  expect(res.body.downloads).toEqual([
    {
      title: 'Test toolkit',
      slug: toolkit.slug,
      version: '1.0',
      downloadedAt: expect.any(String),
    },
  ]);
  expect((await other.client.get('/api/me/downloads')).body.downloads).toEqual(
    [],
  );
});

describe('DELETE /api/me', () => {
  test('needs the typed confirmation', async () => {
    const { client } = await createUser();
    for (const body of [{}, { confirm: 'delete' }]) {
      expect((await client.delete('/api/me', body)).status).toBe(400);
    }
    expect((await client.get('/api/me')).status).toBe(200);
  });

  test('erases personal data and ends every session', async () => {
    const { client, email } = await createUser({ marketingOptIn: true });
    const id = await findId(email);
    const phone = createClient();
    await phone.post('/api/auth/login', { email, password: PASSWORD });

    const res = await client.delete('/api/me', { confirm: 'DELETE' });
    expect(res.status).toBe(204);
    expect((await client.get('/api/me')).status).toBe(401);
    expect((await phone.get('/api/me')).status).toBe(401);

    const { rows } = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    expect(rows[0]).toMatchObject({
      name: null,
      email: null,
      password_hash: null,
      marketing_opt_in: false,
      deleted_at: expect.any(Date),
    });
    const tokens = await db.query(
      'SELECT 1 FROM auth_tokens WHERE user_id = $1',
      [id],
    );
    expect(tokens.rowCount).toBe(0);
  });

  test('the same email can sign up again', async () => {
    const { client, email } = await createUser();
    await client.delete('/api/me', { confirm: 'DELETE' });
    const again = await createClient().post(
      '/api/auth/signup',
      signupBody({ email }),
    );
    expect(again.status).toBe(201);
  });
});

describe('GET /api/unsubscribe', () => {
  test('works without login, and repeats safely', async () => {
    const { client, email } = await createUser({ marketingOptIn: true });
    const id = await findId(email);
    const link = `/api/unsubscribe?token=${unsubscribeToken(id)}`;
    expect((await createClient().get(link)).status).toBe(200);
    expect((await createClient().get(link)).status).toBe(200);
    expect(await optIn(client)).toBe(false);
    expect(await eventsOf(id)).toEqual([
      'opt_in signup',
      'opt_out unsubscribe_link',
    ]);
  });

  test("rejects changed tokens, such as another user's ID", async () => {
    const { client, email } = await createUser({ marketingOptIn: true });
    const id = await findId(email);
    const signature = unsubscribeToken(id + 1).split('.')[1];
    for (const token of [`${id}.${signature}`, `${id}.`, 'nope', '']) {
      const res = await createClient().get(`/api/unsubscribe?token=${token}`);
      expect(res.status).toBe(400);
    }
    expect(await optIn(client)).toBe(true);
  });
});

test('db:cleanup removes only old unverified and deleted accounts', async () => {
  const age = (id, column, days) =>
    db.query(
      `UPDATE users SET ${column} = now() - make_interval(days => $2)
       WHERE id = $1`,
      [id, days],
    );
  const make = async (options) => findId((await createUser(options)).email);
  const makeDeleted = async (days) => {
    const { client, email } = await createUser();
    const id = await findId(email);
    await client.delete('/api/me', { confirm: 'DELETE' });
    await age(id, 'deleted_at', days);
    return id;
  };

  const oldVerified = await make();
  await age(oldVerified, 'created_at', 400);
  const newUnverified = await make({ verified: false });
  const oldUnverified = await make({ verified: false });
  await age(oldUnverified, 'created_at', 8);
  const newDeleted = await makeDeleted(20);
  const oldDeleted = await makeDeleted(22);

  const { status, stdout } = spawnSync(
    process.execPath,
    ['scripts/cleanup.js'],
    { cwd: path.join(__dirname, '..'), encoding: 'utf8' },
  );
  expect(status).toBe(0);
  expect(stdout).toMatch(/Accounts removed: \d+/);
  expect(stdout).not.toContain('@');

  const { rows } = await db.query(
    'SELECT id FROM users WHERE id = ANY($1) ORDER BY id',
    [[oldVerified, newUnverified, oldUnverified, newDeleted, oldDeleted]],
  );
  expect(rows.map((r) => r.id)).toEqual([
    oldVerified,
    newUnverified,
    newDeleted,
  ]);
});
