const argon2 = require('argon2');

// OWASP's argon2id minimum. The library's default uses 64 MB per hash, which
// a few logins at once could turn into a crash on a 512 MB free server.
const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
};

const hash = (password) => argon2.hash(password, OPTIONS);
const verify = (passwordHash, password) =>
  argon2.verify(passwordHash, password);

module.exports = { hash, verify };
