const { spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const { Client } = require('pg');

// Creates an empty throwaway database next to the test one.
async function createScratchDb() {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) throw new Error('Set TEST_DATABASE_URL to run these tests');

  const name = `scratch_${randomUUID().replaceAll('-', '')}`;
  const url = new URL(testUrl);
  url.pathname = `/${name}`;

  const admin = new Client({ connectionString: testUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  const client = new Client({ connectionString: url.href });
  await client.connect();

  return {
    client,
    // Runs an npm script against this database, for example 'db:migrate'.
    npmRun(script) {
      const result = spawnSync(`npm run ${script}`, {
        cwd: path.join(__dirname, '..', '..'),
        shell: true,
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: url.href },
      });
      if (result.status !== 0) {
        throw new Error(`${script} failed:\n${result.stdout}${result.stderr}`);
      }
    },
    async drop() {
      await client.end();
      await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
      await admin.end();
    },
  };
}

module.exports = { createScratchDb };
