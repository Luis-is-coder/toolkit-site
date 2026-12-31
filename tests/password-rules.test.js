const { createHash } = require('node:crypto');
const {
  createClient,
  createUser,
  signupBody,
  waitForEmail,
  tokenFrom,
} = require('./helpers/client');

const signup = (password, changes) =>
  createClient().post('/api/auth/signup', signupBody({ password, ...changes }));

afterEach(() => {
  global.network.leaksDown = false;
});

test('accepts 15 characters of any kind, and no fewer', async () => {
  expect((await signup('only fourteen!')).status).toBe(400);
  expect((await signup('fifteen letters')).status).toBe(201);
  expect((await signup('စကားဝှက် ရှည်ရှည် 🔑')).status).toBe(201);
});

test('signup refuses a leaked password and says why', async () => {
  const res = await signup(global.LEAKED_PASSWORD);
  expect(res.status).toBe(400);
  expect(res.body.error.fields.password).toMatch(/data leak/);
});

test('a reset refuses a leaked password and keeps the link working', async () => {
  const { email } = await createUser();
  const client = createClient();
  await client.post('/api/auth/password-reset', { email });
  const token = tokenFrom(await waitForEmail(email, { after: 1 }));
  const confirm = (password) =>
    client.post('/api/auth/password-reset/confirm', { token, password });

  const res = await confirm(global.LEAKED_PASSWORD);
  expect(res.status).toBe(400);
  expect(res.body.error.fields.password).toMatch(/data leak/);
  expect((await confirm('a brand new password')).status).toBe(200);
});

test('only 5 characters of the hash leave the server', async () => {
  const password = 'a very private password';
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  global.leakCalls.length = 0;
  await signup(password);
  expect(global.leakCalls).toHaveLength(1);
  const [{ url, options }] = global.leakCalls;
  expect(url.split('/').at(-1)).toBe(hash.slice(0, 5));
  expect(options.body).toBeUndefined();
  expect(options.headers).toEqual({ 'Add-Padding': 'true' });
});

test('signup still works when the leak list is down', async () => {
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  global.network.leaksDown = true;
  expect((await signup('a very private password')).status).toBe(201);
  const logged = log.mock.calls.flat().join(' ');
  expect(logged).toContain('Leaked password check failed');
  expect(logged).not.toContain('private');
  log.mockRestore();
});
