const { spawnSync } = require('node:child_process');
const path = require('node:path');
const express = require('express');
const request = require('supertest');
const { createApp } = require('../src/app');
const { AppError } = require('../src/errors');
const { requestId } = require('../src/middleware/request-id');
const { errorHandler } = require('../src/middleware/errors');

const app = createApp();

describe('startup', () => {
  const start = (env) =>
    spawnSync(process.execPath, ['src/server.js'], {
      cwd: path.join(__dirname, '..'),
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        NODE_ENV: 'development',
        DATABASE_URL: 'postgres://u:s3cret-pw@localhost/app',
        ...env,
      },
    });

  test.each([
    'DATABASE_URL',
    'SESSION_SECRET',
    'SITE_URL',
    'EMAIL_API_KEY',
    'EMAIL_FROM',
    'STORAGE_ENDPOINT',
    'STORAGE_BUCKET',
    'STORAGE_KEY',
    'STORAGE_SECRET',
    'CAPTCHA_SECRET',
  ])('stops and names %s when it is missing', (name) => {
    const { status, stderr } = start({ [name]: '' });
    expect(status).toBe(1);
    expect(stderr).toContain(`Missing environment variable: ${name}`);
    expect(stderr).not.toContain('s3cret-pw');
  });

  test('refuses a short session secret in production', () => {
    const { status, stderr } = start({
      NODE_ENV: 'production',
      CAPTCHA_SITE_KEY: 'key',
      SESSION_SECRET: 'too-short-value',
    });
    expect(status).toBe(1);
    expect(stderr).toContain('SESSION_SECRET must be at least 32');
    expect(stderr).not.toContain('too-short-value');
  });
});

describe('app', () => {
  test('GET /healthz is ok', async () => {
    const res = await request(app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('an unknown route gives a JSON 404 with a request ID', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { message: 'Not found', requestId: res.headers['x-request-id'] },
    });
  });

  test('sends security headers and hides Express', async () => {
    const { headers } = await request(app).get('/healthz');
    expect(headers['content-security-policy']).toBeDefined();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['strict-transport-security']).toBeDefined();
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('rejects invalid JSON without echoing it', async () => {
    const res = await request(app)
      .post('/healthz')
      .type('json')
      .send('{"password": hunter2');
    expect(res.status).toBe(400);
    expect(res.text).not.toContain('hunter2');
  });

  test('rejects a body over 20 KB', async () => {
    const res = await request(app)
      .post('/healthz')
      .send({ text: 'a'.repeat(21_000) });
    expect(res.status).toBe(413);
  });

  test('a badly encoded URL gives 400, not 500', async () => {
    const res = await request(app).get('/%E0%A4%A');
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.status).toBeLessThan(500);
  });
});

describe('error handler', () => {
  const failWith = (err) => {
    const failing = express();
    failing.use(requestId);
    failing.get('/fail', () => {
      throw err;
    });
    failing.use(errorHandler);
    return request(failing).get('/fail?token=s3cret-token');
  };

  test('hides and logs unexpected errors', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await failWith(new Error('SELECT * FROM users failed'));
    expect(res.status).toBe(500);
    expect(Object.keys(res.body.error)).toEqual(['message', 'requestId']);
    expect(res.text).not.toMatch(/SELECT|at .*\.js/);

    const logged = log.mock.calls.flat().join(' ');
    expect(logged).toContain(res.body.error.requestId);
    expect(logged).toContain('SELECT * FROM users failed');
    expect(logged).not.toContain('s3cret-token');
    log.mockRestore();
  });

  test('shows the message and fields of an AppError', async () => {
    const res = await failWith(
      new AppError(400, 'Check the form', { email: 'Enter an email' }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      message: 'Check the form',
      fields: { email: 'Enter an email' },
    });
  });
});
