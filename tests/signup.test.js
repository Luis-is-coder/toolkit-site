const db = require('../src/db');
const { createClient, signupBody, newEmail } = require('./helpers/client');

const signup = (changes) =>
  createClient().post('/api/auth/signup', signupBody(changes));

const findUser = async (email) =>
  (await db.query('SELECT * FROM users WHERE email = $1', [email])).rows[0];

const consentOf = async (userId) =>
  (
    await db.query(
      `SELECT action, source, policy_version FROM consent_events
       WHERE user_id = $1`,
      [userId],
    )
  ).rows;

describe('POST /api/auth/signup', () => {
  test('creates an unverified user and never returns the password', async () => {
    const body = signupBody();
    const res = await createClient().post('/api/auth/signup', body);
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual(['message']);
    expect(res.text).not.toMatch(/password|argon2/i);
    expect(res.headers['set-cookie']).toBeUndefined();

    const user = await findUser(body.email);
    expect(user.email_verified_at).toBeNull();
    expect(user.password_hash).toMatch(/^\$argon2id\$/);
    expect(user.password_hash).not.toContain(body.password);
  });

  test('without the opt-in, saves false, no time and no consent row', async () => {
    const email = newEmail();
    await signup({ email, marketingOptIn: undefined });
    const user = await findUser(email);
    expect(user.marketing_opt_in).toBe(false);
    expect(user.marketing_opt_in_at).toBeNull();
    expect(await consentOf(user.id)).toEqual([]);
  });

  test('with the opt-in, saves the time and a consent row', async () => {
    const email = newEmail();
    await signup({ email, marketingOptIn: true });
    const user = await findUser(email);
    expect(user.marketing_opt_in).toBe(true);
    expect(user.marketing_opt_in_at).toBeInstanceOf(Date);
    expect(await consentOf(user.id)).toEqual([
      { action: 'opt_in', source: 'signup', policy_version: '1.0' },
    ]);
  });

  test('rejects a taken email in any letter case', async () => {
    const email = newEmail();
    await signup({ email });
    const res = await signup({ email: ` ${email.toUpperCase()} ` });
    expect(res.status).toBe(409);
    expect(res.body.error.fields).toHaveProperty('email');
  });

  test('two signups at once create one account', async () => {
    const email = newEmail();
    const results = await Promise.all([signup({ email }), signup({ email })]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  test.each([
    ['name', { name: '   ' }],
    ['name', { name: 'a'.repeat(101) }],
    ['name', { name: 'Ada\r\nBcc: x@example.com' }],
    ['email', { email: 'not-an-email' }],
    ['email', { email: undefined }],
    ['email', { email: { $ne: null } }],
    ['password', { password: 'short' }],
    ['password', { password: 'a'.repeat(14) }],
    ['password', { password: 'a'.repeat(129) }],
    ['marketingOptIn', { marketingOptIn: 'yes' }],
  ])('an invalid %s gives 400 (%j)', async (field, change) => {
    const res = await signup(change);
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  });

  test('an empty request lists every missing field', async () => {
    const res = await createClient().post('/api/auth/signup');
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toEqual([
      'name',
      'email',
      'password',
    ]);
  });

  test('stores special characters as plain text', async () => {
    const email = newEmail();
    const name = `Robert'); DROP TABLE users;-- <script>`;
    await signup({ email, name });
    expect((await findUser(email)).name).toBe(name);
    const mail = global.outbox.find((m) => m.to === email);
    expect(mail.html).not.toContain('<script>');
  });

  test('still succeeds when the email provider is down', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.network.emailDown = true;
    const email = newEmail();
    expect((await signup({ email })).status).toBe(201);
    global.network.emailDown = false;
    expect(await findUser(email)).toBeDefined();
    expect(log.mock.calls.flat().join(' ')).not.toContain(email);
    log.mockRestore();
  });
});
