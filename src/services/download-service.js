const db = require('../db');
const { AppError } = require('../errors');
const storage = require('./storage-service');

const EXPIRES_IN = 300;

async function createDownload(userId, slug) {
  // Records the download and the access together, or neither.
  const { rows } = await db.query(
    `WITH current AS (
       SELECT v.id, v.toolkit_id, v.file_path
       FROM toolkits t
       JOIN toolkit_versions v ON v.toolkit_id = t.id AND v.is_current
       WHERE t.slug = $2 AND t.is_published
     ), access AS (
       INSERT INTO user_access (user_id, toolkit_id)
       SELECT $1, toolkit_id FROM current
       ON CONFLICT (user_id, toolkit_id) DO NOTHING
     ), event AS (
       INSERT INTO download_events (user_id, toolkit_version_id)
       SELECT $1, id FROM current
     )
     SELECT file_path FROM current`,
    [userId, slug],
  );
  if (!rows[0]) throw new AppError(404, 'Toolkit not found');
  return {
    url: storage.getSignedUrl(rows[0].file_path, EXPIRES_IN),
    expiresIn: EXPIRES_IN,
  };
}

async function listDownloads(userId) {
  const { rows } = await db.query(
    `SELECT t.title, CASE WHEN t.is_published THEN t.slug END AS slug,
            v.version, e.created_at AS "downloadedAt"
     FROM download_events e
     JOIN toolkit_versions v ON v.id = e.toolkit_version_id
     JOIN toolkits t ON t.id = v.toolkit_id
     WHERE e.user_id = $1
     ORDER BY e.created_at DESC, e.id DESC
     LIMIT 100`,
    [userId],
  );
  return rows;
}

module.exports = { createDownload, listDownloads };
