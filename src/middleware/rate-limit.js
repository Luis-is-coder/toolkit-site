const { rateLimit } = require('express-rate-limit');
const { AppError } = require('../errors');

const MINUTE = 60 * 1000;

// Counts are kept in memory, so they reset on a restart and aren't shared
// between servers. That's fine for one small server.
const limit = (max, windowMs) =>
  rateLimit({
    limit: max,
    windowMs,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'Too many tries. Please wait and try again.')),
  });

const createLimits = () => ({
  api: limit(300, MINUTE),
  login: limit(5, MINUTE),
  signup: limit(10, 60 * MINUTE),
  emailLink: limit(5, 15 * MINUTE),
  download: limit(20, MINUTE),
  resetConfirm: limit(10, 15 * MINUTE),
});

module.exports = { createLimits };
