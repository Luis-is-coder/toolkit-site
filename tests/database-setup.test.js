const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');

const ROOT = path.join(__dirname, '..');
const TEST_URL = process.env.TEST_DATABASE_URL;
const FIXTURES = '-- -m tests/fixtures/migrations';

jest.setTimeout(30_000);

// Child processes get only the variables each test sets. An empty string
// counts as missing, and stops a local .env file from filling the gap.
function run(command, env) {
  const result = spawnSync(command, {
    cwd: ROOT,
    shell: true,
    encoding: 'utf8',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      DATABASE_URL: '',
      TEST_DATABASE_URL: '',
      ...env,
    },
  });
  return { status: result.status, output: result.stdout + result.stderr };
}

describe('src/config.js', () => {
  const load = (env) =>
    run(`node -p "require('./src/config').databaseUrl"`, env);

  test('uses DATABASE_URL outside tests', () => {
    const { output } = load({
      DATABASE_URL: 'postgres://localhost/dev',
      TEST_DATABASE_URL: 'postgres://localhost/test',
    });
    expect(output.trim()).toBe('postgres://localhost/dev');
  });

  test('uses TEST_DATABASE_URL in tests', () => {
    const { output } = load({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://localhost/dev',
      TEST_DATABASE_URL: 'postgres://localhost/test',
    });
    expect(output.trim()).toBe('postgres://localhost/test');
  });

  test('fails and names DATABASE_URL when it is missing', () => {
    const { status, output } = load({});
    expect(status).not.toBe(0);
    expect(output).toMatch(/\bDATABASE_URL\b/);
  });

  test('never falls back to the development database in tests', () => {
    const { status, output } = load({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://localhost/dev',
    });
    expect(status).not.toBe(0);
    expect(output).toMatch(/\bTEST_DATABASE_URL\b/);
  });
});

describe('src/db.js', () => {
  const loadDb = () => require('../src/db');

  test('exposes only query()', () => {
    const db = loadDb();
    expect(Object.keys(db)).toEqual(['query']);
    expect(typeof db.query).toBe('function');
  });

  test('connects to the test database', async () => {
    const { rows } = await loadDb().query('SELECT current_database() AS name');
    expect(rows).toEqual([{ name: 'toolkit_site_test' }]);
  });

  test('sends params as data, not SQL', async () => {
    const value = `'; DROP TABLE users; -- " <script>`;
    const { rows } = await loadDb().query('SELECT $1::text AS value', [value]);
    expect(rows).toEqual([{ value }]);
  });

  test('rejects when the SQL is invalid', async () => {
    const db = loadDb();
    // 42601 is the Postgres code for a syntax error
    await expect(db.query('SELEC 1')).rejects.toMatchObject({ code: '42601' });
  });
});

describe('migration scripts', () => {
  // A throwaway database, so these can't disturb other tests.
  const scratchName = `toolkit_site_scratch_${process.pid}`;
  let admin;
  let scratch;
  let env;

  const tables = async () => {
    const { rows } = await scratch.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    return rows.map((row) => row.table_name);
  };

  beforeAll(async () => {
    if (!TEST_URL) throw new Error('Set TEST_DATABASE_URL to run these tests');
    admin = new Client({ connectionString: TEST_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${scratchName}`);

    const url = new URL(TEST_URL);
    url.pathname = `/${scratchName}`;
    env = { DATABASE_URL: url.href };
    scratch = new Client({ connectionString: url.href });
    await scratch.connect();
  });

  afterAll(async () => {
    await scratch?.end();
    await admin?.query(`DROP DATABASE IF EXISTS ${scratchName} WITH (FORCE)`);
    await admin?.end();
  });

  test('db:migrate applies a migration and db:rollback undoes it', async () => {
    expect(run(`npm run db:migrate ${FIXTURES}`, env).status).toBe(0);
    expect(await tables()).toContain('widgets');

    expect(run(`npm run db:rollback ${FIXTURES}`, env).status).toBe(0);
    expect(await tables()).not.toContain('widgets');
  });

  test('db:reset removes everything, then runs the migrations', async () => {
    await scratch.query('CREATE TABLE leftover (id int)');

    expect(run(`npm run db:reset ${FIXTURES}`, env).status).toBe(0);
    expect(await tables()).toEqual(['pgmigrations', 'widgets']);
  });
});

describe('db:reset safety', () => {
  test.each([
    ['a remote host', 'postgres://u:s3cret-pw@db.example.com/app'],
    [
      'a remote host hidden in ?host=',
      'postgres://u:s3cret-pw@localhost/app?host=db.example.com',
    ],
  ])('refuses %s without printing the password', (_name, url) => {
    const { status, output } = run('npm run db:reset', { DATABASE_URL: url });
    expect(status).not.toBe(0);
    expect(output).toMatch(/refus/i);
    expect(output).not.toContain('s3cret-pw');
  });

  test('fails and names DATABASE_URL when it is missing', () => {
    const { status, output } = run('npm run db:reset', {});
    expect(status).not.toBe(0);
    expect(output).toMatch(/\bDATABASE_URL\b/);
  });
});
