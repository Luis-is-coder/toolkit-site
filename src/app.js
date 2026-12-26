const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const { createSession } = require('./middleware/session');
const { requireSameOrigin } = require('./middleware/csrf');
const { createLimits } = require('./middleware/rate-limit');
const { requestId } = require('./middleware/request-id');
const { createAuthRoutes } = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const { notFound, errorHandler } = require('./middleware/errors');

// Builds the app without listening, so tests can use it directly.
function createApp() {
  const app = express();
  const limits = createLimits();
  app.set('trust proxy', config.trustProxyHops);

  app.use(requestId);
  app.use(helmet());
  app.use(express.json({ limit: '20kb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', (_req, res, next) => {
    // API answers can depend on who is asking, so nothing may cache them.
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', limits.api, requireSameOrigin, createSession());
  app.use('/api/auth', createAuthRoutes(limits));
  app.use('/api', catalogRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
