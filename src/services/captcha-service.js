const config = require('../config');
const { AppError } = require('../errors');

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const FAILED = 'Please complete the check that you are human';

// Throws unless Cloudflare confirms the token from the signup form.
async function check(token, ip) {
  if (typeof token !== 'string' || !token || token.length > 2048) {
    throw new AppError(400, FAILED, { captchaToken: FAILED });
  }
  let result;
  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({
        secret: config.captcha.secret,
        response: token,
        remoteip: ip,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    result = await res.json();
  } catch (err) {
    console.error('CAPTCHA check failed:', err.message);
    throw new AppError(503, 'Signup is not available right now. Try later.');
  }
  if (!result.success) {
    throw new AppError(400, FAILED, { captchaToken: FAILED });
  }
}

module.exports = { check };
