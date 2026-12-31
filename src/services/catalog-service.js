const db = require('../db');
const { AppError } = require('../errors');

// Never select file_path here: these rows go straight to the client.
async function listCategories() {
  const { rows } = await db.query(
    `SELECT c.slug, c.title, c.description,
            count(v.id)::int AS "toolkitCount"
     FROM categories c
     LEFT JOIN toolkits t ON t.category_id = c.id AND t.is_published
     LEFT JOIN toolkit_versions v ON v.toolkit_id = t.id AND v.is_current
     GROUP BY c.id
     ORDER BY c.sort_order, c.id`,
  );
  return rows;
}

async function categoryExists(slug) {
  const { rowCount } = await db.query(
    'SELECT 1 FROM categories WHERE slug = $1',
    [slug],
  );
  return rowCount > 0;
}

async function listToolkits(category) {
  if (category && !(await categoryExists(category))) {
    throw new AppError(404, 'Category not found');
  }
  const { rows } = await db.query(
    `SELECT t.slug, t.title, t.summary, c.slug AS category,
            v.version, v.tested_at AS "testedAt"
     FROM toolkits t
     JOIN categories c ON c.id = t.category_id
     JOIN toolkit_versions v ON v.toolkit_id = t.id AND v.is_current
     WHERE t.is_published AND ($1::text IS NULL OR c.slug = $1)
     ORDER BY t.created_at DESC, t.id DESC`,
    [category ?? null],
  );
  return rows;
}

async function getToolkit(slug) {
  const { rows } = await db.query(
    `SELECT t.slug, t.title, t.summary, c.slug AS category,
            c.title AS "categoryTitle", v.version,
            v.tested_at AS "testedAt", v.tested_with AS "testedWith",
            v.sha256, v.size_bytes AS "sizeBytes", v.changelog,
            v.readme_md AS readme, v.file_tree AS "fileTree",
            v.screenshot_path AS "screenshotUrl"
     FROM toolkits t
     JOIN categories c ON c.id = t.category_id
     JOIN toolkit_versions v ON v.toolkit_id = t.id AND v.is_current
     WHERE t.is_published AND t.slug = $1`,
    [slug],
  );
  if (!rows[0]) throw new AppError(404, 'Toolkit not found');
  // Every toolkit is MIT (docs/scope.md), so it isn't stored per toolkit.
  return { ...rows[0], licence: 'MIT' };
}

module.exports = { listCategories, listToolkits, getToolkit, categoryExists };
