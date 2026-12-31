const request = require('supertest');
const { createApp } = require('../src/app');
const { createCategory, createToolkit } = require('./helpers/fixtures');

const app = createApp();
const get = async (path) => {
  const res = await request(app).get(path);
  // Checked on every catalog response, including errors.
  expect(res.text).not.toMatch(/file_?path|secret-path|storage\.example\.com/i);
  return res;
};

let category;
let toolkit;
let draft;
let versionless;

beforeAll(async () => {
  category = await createCategory();
  toolkit = await createToolkit({ category });
  draft = await createToolkit({ category, published: false });
  versionless = await createToolkit({ category, current: false });
});

describe('GET /api/categories', () => {
  test('lists the 7 categories in order', async () => {
    const res = await get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.categories.slice(0, 7).map((c) => c.slug)).toEqual([
      'ai-agent-packs',
      'database-seeds',
      'devops-configs',
      'test-suites',
      'email-and-error-pages',
      'checklists-and-playbooks',
      'utility-modules',
    ]);
  });

  test('counts only published toolkits with a current version', async () => {
    const { body } = await get('/api/categories');
    expect(body.categories.find((c) => c.slug === category.slug)).toEqual({
      slug: category.slug,
      title: 'Test category',
      description: 'For tests',
      toolkitCount: 1,
    });
  });
});

describe('GET /api/toolkits', () => {
  test('filters by category and hides unpublished toolkits', async () => {
    const res = await get(`/api/toolkits?category=${category.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.toolkits).toEqual([
      {
        slug: toolkit.slug,
        title: 'Test toolkit',
        summary: 'For tests',
        category: category.slug,
        version: '1.0',
        testedAt: expect.any(String),
      },
    ]);
  });

  test('lists every category without a filter', async () => {
    const { body } = await get('/api/toolkits');
    const slugs = body.toolkits.map((t) => t.slug);
    expect(slugs).toContain(toolkit.slug);
    expect(slugs).not.toContain(draft.slug);
    expect(slugs).not.toContain(versionless.slug);
  });

  test('an unknown category gives 404', async () => {
    expect((await get('/api/toolkits?category=nope')).status).toBe(404);
  });

  test.each([
    `category=${encodeURIComponent("' OR 1=1 --")}`,
    'category=a&category=b',
    'category=',
  ])('a malformed filter (%s) gives 400', async (query) => {
    const res = await get(`/api/toolkits?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('category');
  });
});

describe('GET /api/toolkits/:slug', () => {
  test('returns the toolkit page content', async () => {
    const res = await get(`/api/toolkits/${toolkit.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.toolkit).toEqual({
      slug: toolkit.slug,
      title: 'Test toolkit',
      summary: 'For tests',
      category: category.slug,
      categoryTitle: 'Test category',
      version: '1.0',
      testedAt: expect.any(String),
      testedWith: 'Node 24',
      sha256: 'a'.repeat(64),
      sizeBytes: 2048,
      changelog: 'First release',
      readme: '# Test toolkit',
      fileTree: 'README.md',
      screenshotUrl: '/screenshots/test.png',
      licence: 'MIT',
    });
  });

  test('unknown, unpublished and versionless toolkits look the same', async () => {
    for (const slug of ['nope', draft.slug, versionless.slug]) {
      const res = await get(`/api/toolkits/${slug}`);
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Toolkit not found');
    }
  });

  test('a malformed slug gives 400', async () => {
    expect((await get('/api/toolkits/Bad%20Slug')).status).toBe(400);
  });
});
