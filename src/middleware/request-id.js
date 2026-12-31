const { randomUUID } = require('node:crypto');

// Links the message a user sees to the matching line in the server log.
function requestId(req, res, next) {
  req.id = randomUUID();
  res.set('X-Request-Id', req.id);
  next();
}

module.exports = { requestId };
