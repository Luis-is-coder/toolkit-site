const { spawnSync } = require('node:child_process');
const path = require('node:path');
require('./env');

// Gives every test run a clean test database with all migrations applied.
module.exports = () => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('Set TEST_DATABASE_URL in .env to run the tests');
  }
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ['scripts/db-reset.js'],
    {
      cwd: path.join(__dirname, '..', '..'),
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: url },
    },
  );
  if (status !== 0) {
    throw new Error(`Could not prepare the test database:\n${stdout}${stderr}`);
  }
};
