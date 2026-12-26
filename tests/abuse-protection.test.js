const request = require('supertest');
const { createClient, signupBody, newEmail } = require('./helpers/client');

describe('rate limits', () => {
  const badLogin = { email: 'nobody@example.com', password: 'wrong' };

  test('the 6th login in a minute gives 429', async () => {
    const client = createClient();
    for (let i = 0; i < 5; i += 1) {
      expect((await client.post('/api/auth/login', badLogin)).status).toBe(401);
    }
    const res = await client.post('/api/auth/login', badLogin);
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
    expect(res.body.error.message).toMatch(/wait/);
  });

  test('the 11th signup in an hour gives 429', async () => {
    const client = createClient();
    for (let i = 0; i < 10; i += 1) {
      expect((await client.post('/api/auth/signup')).status).toBe(400);
    }
    expect((await client.post('/api/auth/signup')).status).toBe(429);
  });

  test('reset and resend requests share one limit', async () => {
    const client = createClient();
    const body = { email: newEmail() };
    for (const path of ['reset', 'reset', 'reset', 'resend', 'resend']) {
      const url = path === 'reset' ? 'password-reset' : 'resend-verification';
      expect((await client.post(`/api/auth/${url}`, body)).status).toBe(200);
    }
    const res = await client.post('/api/auth/password-reset', body);
    expect(res.status).toBe(429);
  });

  test('confirming a reset is limited', async () => {
    const client = createClient();
    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      const res = await client.post('/api/auth/password-reset/confirm');
      statuses.push(res.status);
    }
    expect(statuses).toEqual([...Array(10).fill(400), 429]);
  });
});

describe('CAPTCHA on signup', () => {
  test.each([[undefined], [''], ['robot'], [['human']], ['a'.repeat(3000)]])(
    'a bad token gives 400 and no account',
    async (captchaToken) => {
      const client = createClient();
      const body = signupBody();
      const res = await client.post('/api/auth/signup', {
        ...body,
        captchaToken,
      });
      expect(res.status).toBe(400);
      expect(res.body.error.fields).toHaveProperty('captchaToken');
      // The same email still works, so no account was made.
      expect((await client.post('/api/auth/signup', body)).status).toBe(201);
    },
  );

  test('fails closed when Cloudflare is down', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.network.captchaDown = true;
    const res = await createClient().post('/api/auth/signup', signupBody());
    global.network.captchaDown = false;
    log.mockRestore();
    expect(res.status).toBe(503);
  });
});

describe('CSRF', () => {
  const { app } = createClient();
  const paths = [
    ['post', '/api/auth/signup'],
    ['post', '/api/auth/login'],
    ['post', '/api/auth/logout'],
    ['post', '/api/auth/password-reset'],
    ['patch', '/api/me'],
    ['delete', '/api/me'],
    ['post', '/api/toolkits/anything/download'],
  ];

  test.each(paths)('%s %s needs our Origin', async (method, path) => {
    for (const origin of [
      undefined,
      'null',
      'https://evil.example',
      'http://localhost:3000.evil.example',
    ]) {
      const req = request(app)[method](path);
      if (origin) req.set('Origin', origin);
      expect((await req).status).toBe(403);
    }
  });

  test('reading needs no Origin', async () => {
    expect((await request(app).get('/api/categories')).status).toBe(200);
  });
});
