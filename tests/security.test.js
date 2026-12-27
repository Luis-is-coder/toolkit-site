// Tests for the findings in docs/security-review.md.
const db = require('../src/db');
const { createClient, createUser, newEmail } = require('./helpers/client');

test('using a session does not make it last longer', async () => {
  const { client, email } = await createUser();
  const readExpiry = async () =>
    (
      await db.query(
        `SELECT s.expire FROM sessions s
         JOIN users u ON s.sess ->> 'userId' = u.id::text WHERE u.email = $1`,
        [email],
      )
    ).rows[0].expire.getTime();
  const before = await readExpiry();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  expect((await client.get('/api/me')).status).toBe(200);
  expect(await readExpiry()).toBe(before);
});

test('one account is protected against guesses from many addresses', async () => {
  const { app } = createClient();
  app.set('trust proxy', 1);
  const guess = (email, i) =>
    createClient(app)
      .post('/api/auth/login', { email, password: 'wrong' })
      .set('X-Forwarded-For', `203.0.113.${i}`);

  const email = newEmail();
  for (let i = 1; i <= 20; i += 1) {
    expect((await guess(email, i)).status).toBe(401);
  }
  expect((await guess(email, 21)).status).toBe(429);
  expect((await guess(` ${email.toUpperCase()}`, 22)).status).toBe(429);
  expect((await guess(newEmail(), 23)).status).toBe(401);
});

test('pages that read the database are limited too', async () => {
  const { app } = createClient();
  const statuses = new Set();
  for (let i = 0; i < 301; i += 1) {
    statuses.add((await createClient(app).get('/categories/nope')).status);
  }
  expect([...statuses]).toEqual([404, 429]);
});
