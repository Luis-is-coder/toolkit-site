// The only file that reads process.env. Never put a value in an error message.
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const isTest = process.env.NODE_ENV === 'test';
// Staging and production both run with NODE_ENV=production.
const isProduction = process.env.NODE_ENV === 'production';

const config = {
  isProduction,
  port: Number(process.env.PORT || 3000),
  // How many proxies in front of the app to trust for the visitor's address.
  trustProxyHops: Number(
    process.env.TRUST_PROXY_HOPS || (isProduction ? 1 : 0),
  ),
  databaseUrl: required(isTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'),
  sessionSecret: required('SESSION_SECRET'),
  // Origin only: no path and no trailing slash.
  siteUrl: new URL(required('SITE_URL')).origin,
  // Shown on the contact page.
  contactEmail: isProduction
    ? required('CONTACT_EMAIL')
    : process.env.CONTACT_EMAIL || 'contact@example.com',
  email: {
    apiKey: required('EMAIL_API_KEY'),
    from: required('EMAIL_FROM'),
  },
  storage: {
    endpoint: required('STORAGE_ENDPOINT').replace(/\/+$/, ''),
    bucket: required('STORAGE_BUCKET'),
    key: required('STORAGE_KEY'),
    secret: required('STORAGE_SECRET'),
  },
  captcha: {
    secret: required('CAPTCHA_SECRET'),
    // Public value. The default is Cloudflare's "always passes" test key.
    siteKey: isProduction
      ? required('CAPTCHA_SITE_KEY')
      : process.env.CAPTCHA_SITE_KEY || '1x00000000000000000000AA',
  },
};

if (isProduction && config.sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be at least 32 characters');
}

module.exports = config;
