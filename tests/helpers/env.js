// Fixed fake settings, so tests never use values from a local .env file.
// The database URL is the one exception: it comes from TEST_DATABASE_URL.
Object.assign(process.env, {
  SESSION_SECRET: 'test-session-secret-that-is-long-enough',
  SITE_URL: 'http://localhost:3000',
  EMAIL_API_KEY: 'test-email-key',
  CONTACT_EMAIL: 'contact@example.com',
  EMAIL_FROM: 'no-reply@example.com',
  STORAGE_ENDPOINT: 'https://storage.example.com',
  STORAGE_BUCKET: 'test-bucket',
  STORAGE_KEY: 'test-storage-key',
  STORAGE_SECRET: 'test-storage-secret',
  CAPTCHA_SECRET: 'test-captcha-secret',
});
