const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const request = require('supertest');
const db = require('../src/db');
const { POLICY_VERSION } = require('../src/constants');
const { createClient } = require('./helpers/client');
const { createCategory, createToolkit } = require('./helpers/fixtures');

const { app } = createClient();
const open = (address) => request(app).get(address).set('Accept', 'text/html');

const PAGES = [
  '/',
  '/signup',
  '/login',
  '/check-email',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/unsubscribe',
  '/account',
  '/privacy',
  '/terms',
  '/contact',
];

describe('pages', () => {
  test.each(PAGES)('%s opens, and all its files exist', async (address) => {
    const res = await open(address);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).not.toContain('{{');
    expect(res.text).not.toContain('undefined');
    for (const [, file] of res.text.matchAll(/(?:src|href)="(\/[^"]*)"/g)) {
      expect([file, (await open(file)).status]).toEqual([file, 200]);
    }
  });

  test.each(PAGES)('%s has a label for every input', async (address) => {
    const { text } = await open(address);
    for (const [, id] of text.matchAll(/<input[^>]*?\sid="([^"]+)"/g)) {
      expect(text).toContain(`<label for="${id}"`);
    }
  });

  test('the marketing box on signup starts unticked', async () => {
    const { text } = await open('/signup');
    const [box] = /<input[^>]*name="marketingOptIn"[^>]*>/.exec(text);
    expect(box).not.toMatch(/checked/);
    expect(text).toContain('data-sitekey="1x00000000000000000000AA"');
  });
});

test('the privacy policy names its version and a future operator', async () => {
  const { text } = await open('/privacy');
  expect(text).toContain(`Version ${POLICY_VERSION}`);
  expect(text).toMatch(/transfer this site[\s\S]*future operator/);
});

test('signup links to the terms and the privacy policy', async () => {
  const [form] = /<form[\s\S]*<\/form>/.exec((await open('/signup')).text);
  expect(form).toContain('href="/terms"');
  expect(form).toContain('href="/privacy"');
});

describe('category and toolkit pages', () => {
  test('show the title and escape HTML', async () => {
    const category = await createCategory();
    const toolkit = await createToolkit({ category });
    await db.query('UPDATE toolkits SET title = $1 WHERE slug = $2', [
      '<script>alert(1)</script>',
      toolkit.slug,
    ]);
    const res = await open(`/toolkits/${toolkit.slug}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('&lt;script&gt;alert(1)');
    expect(res.text).not.toContain('<script>alert');
    expect(res.text).not.toContain('secret-path');

    expect(res.text).toContain('2 KB');
    expect(res.text).toContain('# Test toolkit');

    const page = await open(`/categories/${category.slug}`);
    expect(page.text).toContain('Test category');
  });

  test('unknown and unpublished ones give a 404 page', async () => {
    const draft = await createToolkit({
      category: await createCategory(),
      published: false,
    });
    for (const address of [
      '/toolkits/nope',
      '/toolkits/NOT%20a%20slug',
      `/toolkits/${draft.slug}`,
      '/categories/nope',
      '/nothing-here',
    ]) {
      const res = await open(address);
      expect(res.status).toBe(404);
      expect(res.text).toContain("This page isn't here");
    }
  });
});

describe('error pages', () => {
  test('a crash gives a plain 500 page', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    const query = jest
      .spyOn(db, 'query')
      .mockRejectedValue(new Error('SELECT secret'));
    const res = await open('/toolkits/anything');
    query.mockRestore();
    log.mockRestore();
    expect(res.status).toBe(500);
    expect(res.text).toContain('Something went wrong on our side');
    expect(res.text).toContain(res.headers['x-request-id']);
    expect(res.text).not.toContain('SELECT');
  });

  test('the API answers in JSON even for a browser', async () => {
    const res = await open('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
  });
});

test('the security policy blocks inline scripts and framing', async () => {
  const policy = (await open('/')).headers['content-security-policy'];
  expect(policy).toContain(
    "script-src 'self' https://challenges.cloudflare.com",
  );
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain('unsafe-inline');
});

test('browser code never writes HTML from data', () => {
  const folder = path.join(__dirname, '..', 'public', 'js');
  for (const file of readdirSync(folder)) {
    const code = readFileSync(path.join(folder, file), 'utf8');
    expect(code).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|eval\(/);
  }
});
