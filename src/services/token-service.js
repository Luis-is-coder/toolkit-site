const { createHash, randomBytes } = require('node:crypto');
const db = require('../db');

const LIFETIME_MINUTES = { verify_email: 60, reset_password: 30 };
const MIN_SECONDS_BETWEEN = 60;

const hash = (token) => createHash('sha256').update(token).digest('hex');

// Replaces any earlier unused token. Returns null if one was made in the last
// minute, so nobody can flood an inbox or use up the daily email allowance.
async function issue(userId, purpose) {
  const token = randomBytes(32).toString('base64url');
  const { rowCount } = await db.query(
    `WITH recent AS (
       SELECT 1 FROM auth_tokens
       WHERE user_id = $1 AND purpose = $2
         AND created_at > now() - make_interval(secs => $5)
     ), replaced AS (
       DELETE FROM auth_tokens
       WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM recent)
     )
     INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at)
     SELECT $1, $2, $3, now() + make_interval(mins => $4)
     WHERE NOT EXISTS (SELECT 1 FROM recent)`,
    [
      userId,
      purpose,
      hash(token),
      LIFETIME_MINUTES[purpose],
      MIN_SECONDS_BETWEEN,
    ],
  );
  return rowCount ? token : null;
}

module.exports = { issue, hash, LIFETIME_MINUTES };
