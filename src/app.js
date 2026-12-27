const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const { createSession } = require('./middleware/session');
const { createDownloadRoutes } = require('./routes/downloads');
const meRoutes = require('./routes/me');
const devStorage = require('./routes/dev-storage');
const { requireSameOrigin } = require('./middleware/csrf');
const { createLimits } = require('./middleware/rate-limit');
const { requestId } = require('./middleware/request-id');
const { createAuthRoutes } = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const pageRoutes = require('./routes/pages');
const { notFound, errorHandler } = require('./middleware/errors');

const TURNSTILE = 'https://challenges.cloudflare.com';
const PUBLIC = path.join(__dirname, '..', 'public');

const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", TURNSTILE],
      frameSrc: [TURNSTILE],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      ...(config.isProduction && { upgradeInsecureRequests: [] }),
    },
  },
});

// Builds the app without listening, so tests can use it directly.
function createApp() {
  const app = express();
  const limits = createLimits();
  app.set('trust proxy', config.trustProxyHops);

  app.use(requestId);
  app.use(securityHeaders);
  // Before the JSON parser, because uploads here are plain files.
  if (
    !config.isProduction &&
    config.storage.endpoint === `${config.siteUrl}/dev-storage`
  ) {
    app.use('/dev-storage', devStorage);
  }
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
  app.use('/api', createDownloadRoutes(limits));
  app.use('/api', meRoutes);

  app.use(express.static(PUBLIC, { index: false }));
  app.use(limits.page, pageRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
