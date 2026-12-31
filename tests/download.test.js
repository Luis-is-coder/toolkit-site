const { rm } = require('node:fs/promises');
const path = require('node:path');
const request = require('supertest');
const db = require('../src/db');
const { presign } = require('../src/services/storage-service');
const { createClient, createUser } = require('./helpers/client');
const { createCategory, createToolkit, unique } = require('./helpers/fixtures');

let category;
let toolkit;
let user;
beforeAll(async () => {
  category = await createCategory();
  toolkit = await createToolkit({ category });
  user = await createUser();
});

const download = (client, slug = toolkit.slug) =>
  client.post(`/api/toolkits/${slug}/download`);
const countRows = async (email) => {
  const { rows } = await db.query(
    `SELECT
       (SELECT count(*)::int FROM download_events WHERE user_id = u.id) AS events,
       (SELECT count(*)::int FROM user_access WHERE user_id = u.id) AS access
     FROM users u WHERE email = $1`,
    [email],
  );
  return rows[0];
};

describe('POST /api/toolkits/:slug/download', () => {
  test('returns a signed link that lasts 5 minutes', async () => {
    const log = jest.spyOn(console, 'log');
    const errorLog = jest.spyOn(console, 'error');
    const res = await download(user.client);
    expect(res.status).toBe(200);
    expect(res.body.expiresIn).toBe(300);

    const url = new URL(res.body.url);
    expect(url.origin).toBe('https://storage.example.com');
    expect(url.pathname).toBe(`/test-bucket/${toolkit.filePath}`);
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(res.text).not.toContain('test-storage-secret');
    expect(log).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });

  test('records every download, but access only once', async () => {
    const { client, email } = await createUser();
    await download(client);
    await download(client);
    expect(await countRows(email)).toEqual({ events: 2, access: 1 });
  });

  test('logged out gives 401, even for an unknown toolkit', async () => {
    expect((await download(createClient())).status).toBe(401);
    expect((await download(createClient(), 'nope')).status).toBe(401);
  });

  test('unverified gives 403 and records nothing', async () => {
    const { client, email } = await createUser({ verified: false });
    expect((await download(client)).status).toBe(403);
    expect(await countRows(email)).toEqual({ events: 0, access: 0 });
  });

  test('unknown, unpublished and versionless toolkits give 404', async () => {
    const { client, email } = await createUser();
    const draft = await createToolkit({ category, published: false });
    const empty = await createToolkit({ category, current: false });
    for (const slug of ['nope', draft.slug, empty.slug]) {
      expect((await download(client, slug)).status).toBe(404);
    }
    expect(await countRows(email)).toEqual({ events: 0, access: 0 });
  });

  test('more than 20 a minute gives 429', async () => {
    const { client } = await createUser();
    const statuses = [];
    for (let i = 0; i < 21; i += 1) {
      statuses.push((await download(client, 'nope')).status);
    }
    expect(statuses.at(-2)).toBe(404);
    expect(statuses.at(-1)).toBe(429);
  });
});

test('signing matches the example in the AWS documentation', () => {
  const url = presign({
    method: 'GET',
    url: 'https://examplebucket.s3.amazonaws.com/test.txt',
    key: 'AKIAIOSFODNN7EXAMPLE',
    secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    region: 'us-east-1',
    expiresIn: 86400,
    date: new Date('2013-05-24T00:00:00Z'),
  });
  expect(new URL(url).searchParams.get('X-Amz-Signature')).toBe(
    'aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404',
  );
});

describe('local storage stand-in', () => {
  const bucket = unique('bucket');
  let app;
  let storage;

  const load = (env) => {
    const before = { ...process.env };
    Object.assign(process.env, {
      STORAGE_ENDPOINT: 'http://localhost:3000/dev-storage',
      STORAGE_BUCKET: bucket,
      ...env,
    });
    jest.isolateModules(() => {
      app = require('../src/app').createApp();
      storage = require('../src/services/storage-service');
    });
    process.env = before;
  };
  const local = (url) => url.replace('http://localhost:3000', '');

  afterAll(() =>
    rm(path.join(__dirname, '..', '.dev-storage', bucket), {
      recursive: true,
      force: true,
    }),
  );

  test('saves and returns a file through signed links', async () => {
    load();
    const put = local(storage.signUrl('PUT', 'a/b-v1.0.zip', 60));
    await request(app).put(put).send(Buffer.from('zip')).expect(200);
    const get = local(storage.getSignedUrl('a/b-v1.0.zip', 60));
    const res = await request(app).get(get).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('b-v1.0.zip');
    // A link for reading can't be used for writing.
    await request(app).put(get).send(Buffer.from('bad')).expect(403);
  });

  test('refuses changed, expired and unsafe links', async () => {
    load();
    const link = local(storage.getSignedUrl('a/b-v1.0.zip', 60));
    const old = new Date(Date.now() - 301_000);
    const expired = local(storage.signUrl('GET', 'a/b-v1.0.zip', 300, old));
    const refused = [
      link.replace('b-v1.0', 'other'),
      link.replace('Expires=60', 'Expires=9999'),
      expired,
      link.split('?')[0],
      local(storage.getSignedUrl('../../package.json', 60)),
      local(storage.getSignedUrl('..%2f..%2fpackage.json', 60)),
    ];
    for (const url of refused) {
      expect([403, 404]).toContain((await request(app).get(url)).status);
    }
  });

  test('does not exist in production', async () => {
    load({
      NODE_ENV: 'production',
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      CAPTCHA_SITE_KEY: 'key',
    });
    const link = local(storage.getSignedUrl('a/b-v1.0.zip', 60));
    await request(app).get(link).expect(404);
  });
});
