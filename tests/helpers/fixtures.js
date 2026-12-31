const { randomBytes } = require('node:crypto');
const db = require('../../src/db');

// Test files run at the same time on one database, so every fixture is unique.
const unique = (prefix) => `${prefix}-${randomBytes(6).toString('hex')}`;

async function createCategory() {
  const { rows } = await db.query(
    `INSERT INTO categories (slug, title, description, sort_order)
     VALUES ($1, 'Test category', 'For tests', 100) RETURNING id, slug`,
    [unique('category')],
  );
  return rows[0];
}

// Adds a toolkit with one current version. The file path is easy to scan for.
async function createToolkit({ category, published = true, current = true }) {
  const slug = unique('toolkit');
  const { rows } = await db.query(
    `WITH t AS (
       INSERT INTO toolkits (category_id, slug, title, summary, is_published)
       VALUES ($1, $2, 'Test toolkit', 'For tests', $3) RETURNING id
     )
     INSERT INTO toolkit_versions
       (toolkit_id, version, file_path, sha256, size_bytes, tested_with,
        tested_at, changelog, readme_md, file_tree, screenshot_path, is_current)
     SELECT id, '1.0', $4, repeat('a', 64), 2048, 'Node 24', now(),
            'First release', '# Test toolkit', 'README.md',
            '/screenshots/test.png', $5
     FROM t RETURNING id AS "versionId", toolkit_id AS "toolkitId"`,
    [category.id, slug, published, `secret-path/${slug}-v1.0.zip`, current],
  );
  return { slug, filePath: `secret-path/${slug}-v1.0.zip`, ...rows[0] };
}

module.exports = { unique, createCategory, createToolkit };
