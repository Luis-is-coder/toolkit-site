// Weekly clean-up. Prints counts only, never names or emails.
const db = require('../src/db');

const REMOVE_USERS = `
  WITH removed AS (
    DELETE FROM users
    WHERE (email_verified_at IS NULL AND deleted_at IS NULL
           AND created_at < now() - interval '7 days')
       OR deleted_at < now() - interval '21 days'
    RETURNING id
  )
  DELETE FROM sessions
  WHERE sess ->> 'userId' IN (SELECT id::text FROM removed)`;

async function main() {
  const count = async () =>
    (await db.query('SELECT count(*)::int AS n FROM users')).rows[0].n;
  const before = await count();
  await db.query(REMOVE_USERS);
  console.log(`Accounts removed: ${before - (await count())}`);

  const tokens = await db.query(
    "DELETE FROM auth_tokens WHERE expires_at < now() - interval '1 day'",
  );
  console.log(`Old tokens removed: ${tokens.rowCount}`);

  const sessions = await db.query('DELETE FROM sessions WHERE expire < now()');
  console.log(`Expired sessions removed: ${sessions.rowCount}`);
}

main().catch((err) => {
  console.error('Clean-up failed:', err.message);
  process.exitCode = 1;
});
