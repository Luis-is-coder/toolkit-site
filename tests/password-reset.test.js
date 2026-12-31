const db = require('../src/db');
const {
  PASSWORD,
  createClient,
  createUser,
  newEmail,
  waitForEmail,
  tokenFrom,
} = require('./helpers/client');

const NEW_PASSWORD = 'a brand new password';
const INVALID = 'This link has expired or was already used';
let user;
let client;

beforeEach(async () => {
  user = await createUser();
  client = createClient();
});

const ask = (email) => client.post('/api/auth/password-reset', { email });
const confirm = (token, password = NEW_PASSWORD) =>
  client.post('/api/auth/password-reset/confirm', { token, password });
const loginStatus = async (password) =>
  (
    await createClient().post('/api/auth/login', {
      email: user.email,
      password,
    })
  ).status;
// Email 0 is the verification email.
const askForToken = async () => {
  await ask(user.email);
  return tokenFrom(await waitForEmail(user.email, { after: 1 }));
};

test('changes the password, once', async () => {
  const token = await askForToken();
  expect((await confirm(token)).status).toBe(200);
  expect(await loginStatus(PASSWORD)).toBe(401);
  expect(await loginStatus(NEW_PASSWORD)).toBe(200);

  const again = await confirm(token, 'yet another password');
  expect(again.status).toBe(400);
  expect(again.body.error.message).toBe(INVALID);
  expect(await loginStatus(NEW_PASSWORD)).toBe(200);
});

test('ends every old session, but only for that user', async () => {
  const other = await createUser();
  await confirm(await askForToken());
  const session = async (c) => (await c.get('/api/auth/session')).body.user;
  expect(await session(user.client)).toBeNull();
  expect(await session(other.client)).not.toBeNull();
});

test('answers the same for known and unknown emails', async () => {
  const known = await ask(user.email);
  const unknownEmail = newEmail();
  const unknown = await ask(unknownEmail);
  expect(unknown.status).toBe(200);
  expect(unknown.body).toEqual(known.body);
  await waitForEmail(user.email, { after: 1 });
  expect(global.outbox.some((m) => m.to === unknownEmail)).toBe(false);
});

test('the token is hashed and lasts 30 minutes', async () => {
  const token = await askForToken();
  const { rows } = await db.query(
    `SELECT t.token_hash, t.expires_at - t.created_at = interval '30 minutes' AS ok
     FROM auth_tokens t JOIN users u ON u.id = t.user_id
     WHERE u.email = $1 AND t.purpose = 'reset_password'`,
    [user.email],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].ok).toBe(true);
  expect(rows[0].token_hash).not.toBe(token);
});

test('rejects expired and fake tokens', async () => {
  const token = await askForToken();
  await db.query(
    `UPDATE auth_tokens SET created_at = now() - interval '1 hour',
       expires_at = now() - interval '1 second'
     WHERE purpose = 'reset_password'
       AND user_id = (SELECT id FROM users WHERE email = $1)`,
    [user.email],
  );
  for (const value of [token, 'fake']) {
    const res = await confirm(value);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(INVALID);
  }
  expect(await loginStatus(PASSWORD)).toBe(200);
});

test('a verification token cannot reset a password', async () => {
  const other = await createUser({ verified: false });
  const token = tokenFrom(await waitForEmail(other.email));
  expect((await confirm(token)).status).toBe(400);
});

test('a weak password does not use up the token', async () => {
  const token = await askForToken();
  const weak = await confirm(token, 'short');
  expect(weak.status).toBe(400);
  expect(weak.body.error.fields).toHaveProperty('password');
  expect((await confirm(token)).status).toBe(200);
});
