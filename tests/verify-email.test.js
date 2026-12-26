const db = require('../src/db');
const {
  createClient,
  signupBody,
  newEmail,
  waitForEmail,
  tokenFrom,
} = require('./helpers/client');

const INVALID = 'This link has expired or was already used';
let client;
let email;
let token;

const verify = (value) => client.get(`/api/auth/verify?token=${value}`);
const isVerified = async () =>
  (
    await db.query(
      'SELECT email_verified_at IS NOT NULL AS ok FROM users WHERE email = $1',
      [email],
    )
  ).rows[0].ok;
const changeToken = (sql) =>
  db.query(
    `UPDATE auth_tokens SET ${sql}
     WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
    [email],
  );

beforeEach(async () => {
  client = createClient();
  email = newEmail();
  await client.post('/api/auth/signup', signupBody({ email }));
  token = tokenFrom(await waitForEmail(email));
});

describe('GET /api/auth/verify', () => {
  test('verifies the email, once', async () => {
    expect((await verify(token)).status).toBe(200);
    expect(await isVerified()).toBe(true);

    const again = await verify(token);
    expect(again.status).toBe(400);
    expect(again.body.error.message).toBe(INVALID);
  });

  test('two clicks at once succeed only once', async () => {
    const results = await Promise.all([verify(token), verify(token)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  test('rejects an expired token', async () => {
    await changeToken(
      "created_at = now() - interval '2 hours', expires_at = now() - interval '1 second'",
    );
    const res = await verify(token);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe(INVALID);
    expect(await isVerified()).toBe(false);
  });

  test('rejects a fake token and a reset token', async () => {
    expect((await verify('fake')).body.error.message).toBe(INVALID);
    await changeToken("purpose = 'reset_password'");
    expect((await verify(token)).status).toBe(400);
  });

  test('rejects a missing token', async () => {
    expect((await client.get('/api/auth/verify')).status).toBe(400);
  });

  test('stores only a hash, valid for 60 minutes', async () => {
    const { rows } = await db.query(
      `SELECT token_hash, expires_at - t.created_at = interval '60 minutes' AS ok
       FROM auth_tokens t JOIN users u ON u.id = t.user_id WHERE email = $1`,
      [email],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].ok).toBe(true);
    expect(rows[0].token_hash).not.toBe(token);
  });

  test('the email links to the page, not the API', async () => {
    const mail = await waitForEmail(email);
    expect(mail.text).toContain('http://localhost:3000/verify-email?token=');
  });
});

describe('POST /api/auth/resend-verification', () => {
  const resend = (address) =>
    client.post('/api/auth/resend-verification', { email: address });

  test('sends a new link that replaces the old one', async () => {
    await changeToken("created_at = now() - interval '2 minutes'");
    expect((await resend(email)).status).toBe(200);
    const fresh = tokenFrom(await waitForEmail(email, { after: 1 }));
    expect((await verify(token)).status).toBe(400);
    expect((await verify(fresh)).status).toBe(200);
  });

  test('answers the same for unknown and known emails', async () => {
    const known = await resend(email);
    const unknown = await resend(newEmail());
    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
  });

  test('sends at most one email a minute', async () => {
    await resend(email);
    await resend(email);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(global.outbox.filter((m) => m.to === email)).toHaveLength(1);
    expect((await verify(token)).status).toBe(200);
  });
});
