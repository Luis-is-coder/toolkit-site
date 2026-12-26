const express = require('express');
const { z } = require('zod');
const downloads = require('../services/download-service');
const { requireVerifiedUser } = require('../middleware/auth');
const { parse, slug } = require('../validate');

function createDownloadRoutes(limits) {
  const router = express.Router();

  router.post(
    '/toolkits/:slug/download',
    limits.download,
    requireVerifiedUser,
    async (req, res) => {
      const params = parse(z.object({ slug }), req.params);
      res.json(await downloads.createDownload(req.user.id, params.slug));
    },
  );

  return router;
}

module.exports = { createDownloadRoutes };
