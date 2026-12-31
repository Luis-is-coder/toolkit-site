const { createHmac, timingSafeEqual } = require('node:crypto');
const config = require('../config');
const db = require('../db');
const { AppError } = require('../errors');
const { POLICY_VERSION } = require('../constants');

// Saves the new choice and its proof together, and only if it changed.
async function setMarketing(userId, optIn, source) {
  await db.query(
    `WITH changed AS (
       UPDATE users SET
         marketing_opt_in = $2,
         marketing_opt_in_at = CASE WHEN $2 THEN now() END
       WHERE id = $1 AND marketing_opt_in <> $2 AND deleted_at IS NULL
       RETURNING id
     )
     INSERT INTO consent_events (user_id, action, source, policy_version)
     SELECT id, CASE WHEN $2 THEN 'opt_in' ELSE 'opt_out' END, $3, $4
     FROM changed`,
    [userId, optIn, source, POLICY_VERSION],
  );
}

const sign = (userId) =>
  createHmac('sha256', config.sessionSecret)
    .update(`unsubscribe:${userId}`)
    .digest('base64url');

// For the link that every marketing email must have.
const unsubscribeToken = (userId) => `${userId}.${sign(userId)}`;

async function unsubscribe(token) {
  const [, id, signature] = /^([1-9]\d{0,9})\.([\w-]{43})$/.exec(token) ?? [];
  const valid =
    id && timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id)));
  if (!valid) throw new AppError(400, 'This unsubscribe link is not valid');
  await setMarketing(Number(id), false, 'unsubscribe_link');
}

module.exports = { setMarketing, unsubscribeToken, unsubscribe };
