const { createHash } = require('node:crypto');
const { AppError } = require('../errors');

const RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const LEAKED =
  'This password has appeared in a data leak. Choose a different one';

// Throws if the password is on Have I Been Pwned's list of leaked passwords.
// Only the first 5 characters of its SHA-1 hash are sent, and hundreds of
// passwords share those, so the service can't tell which one was checked.
async function check(password) {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  let list;
  try {
    const res = await fetch(RANGE_URL + hash.slice(0, 5), {
      // Fills up the answer, so its size doesn't give anything away either.
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    list = await res.text();
  } catch (err) {
    // People can still sign up while the list is down. The length rule holds.
    console.error('Leaked password check failed:', err.message);
    return;
  }
  const line = list
    .split(/\r?\n/)
    .find((entry) => entry.startsWith(`${hash.slice(5)}:`));
  // Padding lines have a count of 0.
  if (line && Number(line.split(':')[1]) > 0) {
    throw new AppError(400, LEAKED, { password: LEAKED });
  }
}

module.exports = { check };
