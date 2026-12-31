const request = require('supertest');
const { createApp } = require('../../src/app');
const { unique } = require('./fixtures');

const PASSWORD = 'correct horse battery';
const newEmail = () => `${unique('user')}@example.com`;

// A browser-like client: it keeps cookies and sends what our pages send.
// Each one gets its own app, so rate limits don't carry over between tests.
function createClient(app = createApp()) {
  const agent = request.agent(app);
  const send = (method) => (path, body) =>
    agent[method](path)
      .set('Origin', 'http://localhost:3000')
      .send(body ?? {});
  return {
    app,
    get: (path) => agent.get(path),
    post: send('post'),
    patch: send('patch'),
    delete: send('delete'),
  };
}

const signupBody = (changes) => ({
  name: 'Ada',
  email: newEmail(),
  password: PASSWORD,
  marketingOptIn: false,
  captchaToken: 'human',
  ...changes,
});

// Some emails are sent after the response, so wait for them briefly.
async function waitForEmail(to, { after = 0 } = {}) {
  for (let i = 0; i < 100; i += 1) {
    const mail = global.outbox.filter((m) => m.to === to)[after];
    if (mail) return mail;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('No email arrived');
}

const tokenFrom = (mail) => /token=([\w-]+)/.exec(mail.text)[1];

// Signs up a new user, verifies the email unless told not to, and logs in.
async function createUser({ verified = true, ...changes } = {}) {
  const client = createClient();
  const body = signupBody(changes);
  await client.post('/api/auth/signup', body);
  if (verified) {
    const token = tokenFrom(await waitForEmail(body.email));
    await client.get(`/api/auth/verify?token=${token}`);
  }
  await client.post('/api/auth/login', {
    email: body.email,
    password: body.password,
  });
  return { client, email: body.email };
}

module.exports = {
  createUser,
  PASSWORD,
  createClient,
  newEmail,
  signupBody,
  waitForEmail,
  tokenFrom,
};
