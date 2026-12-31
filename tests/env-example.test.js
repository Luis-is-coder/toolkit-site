const fs = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

const REQUIRED_KEYS = [
  'DATABASE_URL',
  'TEST_DATABASE_URL',
  'SESSION_SECRET',
  'STORAGE_ENDPOINT',
  'STORAGE_BUCKET',
  'STORAGE_KEY',
  'STORAGE_SECRET',
  'EMAIL_API_KEY',
  'EMAIL_FROM',
  'SITE_URL',
  'CAPTCHA_SECRET',
  'CAPTCHA_SITE_KEY',
];

describe('.env.example', () => {
  const file = path.join(__dirname, '..', '.env.example');
  const env = parseEnv(fs.readFileSync(file, 'utf8'));

  test.each(REQUIRED_KEYS)('lists %s with a placeholder value', (key) => {
    expect(env[key]).toBeTruthy();
  });
});
