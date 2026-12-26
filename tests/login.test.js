const request = require('supertest');
const db = require('../src/db');
const {
  PASSWORD,
  createClient,
  createUser,
  newEmail,
} = require('./helpers/client');

let user;
beforeAll(async () => {
  user = await createUser();
});

const login = (client, changes) =>
  client.post('/api/auth/login', {
    email: user.email,
    password: PASSWORD,
    ...changes,
  });
const cookieOf = (res) => res.headers['set-cookie']?.[0] ?? '';
const sidOf = (res) => cookieOf(res).split(';')[0];

describe('POST /api/auth/login', () => {
  test('logs in and returns only safe fields', async () => {
    const client = createClient();
    const res = await login(client, { email: user.email.toUpperCase() });
    const expected = {
      user: {
        name: 'Ada',
        email: user.email,
        emailVerified: true,
        marketingOptIn: false,
      },
    };
    expect(res.status).toBe(200);
    expect(res.body).toEqual(expected);
    expect((await client.get('/api/auth/session')).body).toEqual(expected);
  });

  test('a wrong password and an unknown email look the same', async () => {
    const wrong = await login(createClient(), { password: 'wrong password' });
    const unknown = await login(createClient(), { email: newEmail() });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
    expect(cookieOf(wrong)).toBe('');
  });

  test('sets a safe cookie', async () => {
    const cookie = cookieOf(await login(createClient()));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  test('the cookie is Secure in production', async () => {
    const before = { ...process.env };
    Object.assign(process.env, {
      NODE_ENV: 'production',
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      CAPTCHA_SITE_KEY: 'key',
    });
    let app;
    jest.isolateModules(() => {
      app = require('../src/app').createApp();
    });
    process.env = before;

    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toMatch(/Secure/);
  });

  test('gives a new session ID on every login', async () => {
    const client = createClient();
    const first = sidOf(await login(client));
    const second = sidOf(await login(client));
    expect(first).not.toBe('');
    expect(second).not.toBe(first);

    const old = await request(client.app)
      .get('/api/auth/session')
      .set('Cookie', first);
    expect(old.body.user).toBeNull();
  });

  test('missing fields give 400', async () => {
    const res = await createClient().post('/api/auth/login');
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields)).toEqual(['email', 'password']);
  });

  test('an unverified user can log in', async () => {
    const { client } = await createUser({ verified: false });
    const { body } = await client.get('/api/auth/session');
    expect(body.user.emailVerified).toBe(false);
  });
});

describe('POST /api/auth/logout', () => {
  test('ends the session on the server', async () => {
    const client = createClient();
    const cookie = sidOf(await login(client));
    const sid = decodeURIComponent(cookie).slice('sid=s:'.length).split('.')[0];
    const count = async () =>
      (await db.query('SELECT 1 FROM sessions WHERE sid = $1', [sid])).rowCount;
    expect(await count()).toBe(1);

    expect((await client.post('/api/auth/logout')).status).toBe(204);
    expect(await count()).toBe(0);
    // A copy of the old cookie no longer works.
    const res = await request(client.app)
      .get('/api/auth/session')
      .set('Cookie', cookie);
    expect(res.body.user).toBeNull();
  });

  test('works when logged out', async () => {
    const res = await createClient().post('/api/auth/logout');
    expect(res.status).toBe(204);
  });
});

test('visitors get no cookie', async () => {
  const res = await createClient().get('/api/auth/session');
  expect(res.body).toEqual({ user: null });
  expect(res.headers['set-cookie']).toBeUndefined();
  expect(res.headers['cache-control']).toBe('no-store');
});
