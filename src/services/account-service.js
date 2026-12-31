const db = require('../db');
const { AppError } = require('../errors');
const { POLICY_VERSION } = require('../constants');
const passwords = require('./password-service');
const tokens = require('./token-service');
const email = require('./email-service');

const UNIQUE_VIOLATION = '23505';
const INVALID_LINK = 'This link has expired or was already used';

async function sendVerificationEmail(user) {
  const token = await tokens.issue(user.id, 'verify_email');
  if (token) await email.sendVerification(user, token);
}

async function signup({ name, email: address, password, marketingOptIn }) {
  const passwordHash = await passwords.hash(password);
  let user;
  try {
    // One statement, so the user and the consent row are saved together.
    const { rows } = await db.query(
      `WITH new_user AS (
         INSERT INTO users
           (name, email, password_hash, marketing_opt_in, marketing_opt_in_at)
         VALUES ($1, $2, $3, $4, CASE WHEN $4 THEN now() END)
         RETURNING id, name, email
       ), consent AS (
         INSERT INTO consent_events (user_id, action, source, policy_version)
         SELECT id, 'opt_in', 'signup', $5 FROM new_user WHERE $4
       )
       SELECT id, name, email FROM new_user`,
      [name, address, passwordHash, marketingOptIn, POLICY_VERSION],
    );
    user = rows[0];
  } catch (err) {
    if (err.code !== UNIQUE_VIOLATION) throw err;
    throw new AppError(409, 'An account with this email already exists', {
      email: 'An account with this email already exists',
    });
  }

  try {
    await sendVerificationEmail(user);
  } catch (err) {
    // The account exists, and the user can ask for another email.
    console.error('Verification email failed:', err.message);
  }
}

async function verifyEmail(token) {
  // One statement, so a token can't be used twice by two clicks at once.
  const { rowCount } = await db.query(
    `WITH used AS (
       UPDATE auth_tokens SET used_at = now()
       WHERE token_hash = $1 AND purpose = 'verify_email'
         AND used_at IS NULL AND expires_at > now()
       RETURNING user_id
     )
     UPDATE users SET email_verified_at = coalesce(email_verified_at, now())
     FROM used WHERE users.id = used.user_id`,
    [tokens.hash(token)],
  );
  if (!rowCount) {
    throw new AppError(400, INVALID_LINK);
  }
}

async function resendVerification(address) {
  const { rows } = await db.query(
    `SELECT id, name, email FROM users
     WHERE email = $1 AND email_verified_at IS NULL`,
    [address],
  );
  if (rows[0]) await sendVerificationEmail(rows[0]);
}

// Checked when the email is unknown, so both cases take about as long.
const decoyHash = passwords.hash('not a real password');

async function login(address, password) {
  const { rows } = await db.query(
    'SELECT id, password_hash FROM users WHERE email = $1',
    [address],
  );
  const hash = rows[0]?.password_hash ?? (await decoyHash);
  const matches = await passwords.verify(hash, password);
  if (!rows[0] || !matches) {
    throw new AppError(401, 'Wrong email or password');
  }
  return rows[0].id;
}

async function getUser(id) {
  const { rows } = await db.query(
    `SELECT id, name, email, email_verified_at IS NOT NULL AS "emailVerified",
            marketing_opt_in AS "marketingOptIn"
     FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [id],
  );
  return rows[0] ?? null;
}

async function requestPasswordReset(address) {
  const { rows } = await db.query(
    'SELECT id, name, email FROM users WHERE email = $1',
    [address],
  );
  if (!rows[0]) return;
  const token = await tokens.issue(rows[0].id, 'reset_password');
  if (token) await email.sendPasswordReset(rows[0], token);
}

async function resetPassword(token, password) {
  const passwordHash = await passwords.hash(password);
  // One statement: use the token, change the password, end every session.
  const { rowCount } = await db.query(
    `WITH used AS (
       UPDATE auth_tokens SET used_at = now()
       WHERE token_hash = $1 AND purpose = 'reset_password'
         AND used_at IS NULL AND expires_at > now()
       RETURNING user_id
     ), ended AS (
       DELETE FROM sessions
       WHERE sess ->> 'userId' IN (SELECT user_id::text FROM used)
     )
     UPDATE users SET password_hash = $2
     FROM used WHERE users.id = used.user_id`,
    [tokens.hash(token), passwordHash],
  );
  if (!rowCount) throw new AppError(400, INVALID_LINK);
}

// Erases personal data now. scripts/cleanup.js removes the empty row later.
async function deleteAccount(id) {
  await db.query(
    `WITH tokens AS (
       DELETE FROM auth_tokens WHERE user_id = $1
     ), ended AS (
       DELETE FROM sessions WHERE sess ->> 'userId' = $1::integer::text
     )
     UPDATE users SET
       deleted_at = now(), name = NULL, email = NULL, password_hash = NULL,
       email_verified_at = NULL,
       marketing_opt_in = false, marketing_opt_in_at = NULL
     WHERE id = $1::integer AND deleted_at IS NULL`,
    [id],
  );
}

module.exports = {
  deleteAccount,
  signup,
  verifyEmail,
  resendVerification,
  login,
  getUser,
  requestPasswordReset,
  resetPassword,
};
