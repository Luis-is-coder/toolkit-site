const db = require('../db');
const { AppError } = require('../errors');
const { POLICY_VERSION } = require('../constants');
const passwords = require('./password-service');
const tokens = require('./token-service');
const email = require('./email-service');

const UNIQUE_VIOLATION = '23505';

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

module.exports = { signup, sendVerificationEmail };
