const express = require('express');
const { z } = require('zod');
const accounts = require('../services/account-service');
const consent = require('../services/consent-service');
const downloads = require('../services/download-service');
const { requireUser, publicUser } = require('../middleware/auth');
const { endSession } = require('../middleware/session');
const { parse } = require('../validate');

const router = express.Router();

router.get('/unsubscribe', async (req, res) => {
  const { token } = parse(
    z.object({ token: z.string('Missing token').max(200) }),
    req.query,
  );
  await consent.unsubscribe(token);
  res.json({ message: "You're unsubscribed from marketing emails." });
});

router.use('/me', requireUser);

router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me', async (req, res) => {
  const { marketingOptIn } = parse(
    z.object({ marketingOptIn: z.boolean('Must be true or false') }),
    req.body,
  );
  await consent.setMarketing(req.user.id, marketingOptIn, 'settings');
  res.json({ user: publicUser(await accounts.getUser(req.user.id)) });
});

router.get('/me/downloads', async (req, res) => {
  res.json({ downloads: await downloads.listDownloads(req.user.id) });
});

router.delete('/me', async (req, res) => {
  parse(
    z.object({ confirm: z.literal('DELETE', 'Type DELETE to confirm') }),
    req.body,
  );
  await accounts.deleteAccount(req.user.id);
  await endSession(req, res);
  res.status(204).end();
});

module.exports = router;
