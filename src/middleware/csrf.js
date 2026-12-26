const config = require('../config');
const { AppError } = require('../errors');

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// Browsers always send Origin with requests that change something, and a page
// can't fake it. So a request from another site can never pass.
function requireSameOrigin(req, _res, next) {
  if (SAFE_METHODS.includes(req.method)) return next();
  if (req.get('Origin') === config.siteUrl) return next();
  next(new AppError(403, 'This request did not come from our site'));
}

module.exports = { requireSameOrigin };
