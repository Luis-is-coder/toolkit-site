// Stands in for the storage provider during local development only.
// app.js never mounts this in production.
const { timingSafeEqual } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const express = require('express');
const config = require('../config');
const { AppError } = require('../errors');
const storage = require('../services/storage-service');

const ROOT = path.join(__dirname, '..', '..', '.dev-storage');
const SAFE_KEY = /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/;

// Signs the same request again and compares, as a real provider does.
function checkSignature(req, _res, next) {
  const key = req.params.key.join('/');
  const time = String(req.query['X-Amz-Date']);
  const expiresIn = Number(req.query['X-Amz-Expires']);
  const date = new Date(
    time.replace(
      /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,
      '$1-$2-$3T$4:$5:$6Z',
    ),
  );
  const denied = new AppError(403, 'The link is not valid or has expired');

  if (req.params.bucket !== config.storage.bucket || !SAFE_KEY.test(key)) {
    return next(denied);
  }
  if (!(Date.now() < date.getTime() + expiresIn * 1000)) return next(denied);

  const expected = new URL(storage.signUrl(req.method, key, expiresIn, date));
  const given = Buffer.from(String(req.query['X-Amz-Signature']));
  const wanted = Buffer.from(expected.searchParams.get('X-Amz-Signature'));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return next(denied);
  }
  req.file = path.join(ROOT, config.storage.bucket, key);
  next();
}

const router = express.Router();

router.get('/:bucket/*key', checkSignature, (req, res, next) => {
  res.download(req.file, { dotfiles: 'allow' }, (err) => {
    if (err && !res.headersSent) next(new AppError(404, 'File not found'));
  });
});

router.put(
  '/:bucket/*key',
  checkSignature,
  express.raw({ type: () => true, limit: '50mb' }),
  async (req, res) => {
    await mkdir(path.dirname(req.file), { recursive: true });
    await writeFile(req.file, req.body);
    res.status(200).end();
  },
);

module.exports = router;
