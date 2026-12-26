const express = require('express');
const { z } = require('zod');
const catalog = require('../services/catalog-service');
const { parse, slug } = require('../validate');

const router = express.Router();

router.get('/categories', async (_req, res) => {
  res.json({ categories: await catalog.listCategories() });
});

router.get('/toolkits', async (req, res) => {
  const { category } = parse(
    z.object({ category: slug.optional() }),
    req.query,
  );
  res.json({ toolkits: await catalog.listToolkits(category) });
});

router.get('/toolkits/:slug', async (req, res) => {
  const params = parse(z.object({ slug }), req.params);
  res.json({ toolkit: await catalog.getToolkit(params.slug) });
});

module.exports = router;
