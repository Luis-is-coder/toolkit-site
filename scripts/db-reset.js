// Deletes everything in the public schema, then runs every migration.
// Local databases only.
const { spawnSync } = require('node:child_process');
const { Client } = require('pg');
const { databaseUrl } = require('../src/config');

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

function createClient() {
  try {
    return new Client({ connectionString: databaseUrl });
  } catch {
    // The original error could contain the URL, and so the password.
    throw new Error('The database URL is not valid');
  }
}

async function main() {
  const client = createClient();
  // Check the host pg will really use: ?host= in the URL overrides the main one.
  if (!LOCAL_HOSTS.includes(client.host)) {
    throw new Error('Refusing to reset: the database is not on localhost');
  }

  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  } finally {
    await client.end();
  }

  const { status } = spawnSync(
    process.execPath,
    [
      'node_modules/node-pg-migrate/bin/node-pg-migrate.js',
      'up',
      ...process.argv.slice(2),
    ],
    {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: databaseUrl },
    },
  );
  process.exitCode = status ?? 1;
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
