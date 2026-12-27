const { Pool } = require('pg');
const { databaseUrl } = require('./config');

const pool = new Pool({
  connectionString: databaseUrl,
  // Fail with an error when the database can't be reached, don't hang.
  connectionTimeoutMillis: 10_000,
  // Idle connections don't keep scripts and tests running.
  allowExitOnIdle: true,
});

// Without this handler, a dropped idle connection would crash the process.
pool.on('error', (err) => {
  console.error('Idle database connection failed:', err.message);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
};
