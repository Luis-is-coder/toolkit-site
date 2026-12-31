const { createHash, createHmac } = require('node:crypto');
const config = require('../config');

const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const hmac = (key, text) => createHmac('sha256', key).update(text).digest();

// encodeURIComponent leaves these five alone, but the S3 rules don't.
const encode = (text) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );

// AWS Signature Version 4 for a presigned URL. Works with any S3-compatible
// provider. Checked against AWS's published example in the tests.
// https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
function presign({ method, url, key, secret, region, expiresIn, date }) {
  const { host, pathname, origin } = new URL(url);
  const time = date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = time.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;

  const query = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${key}/${scope}`],
    ['X-Amz-Date', time],
    ['X-Amz-Expires', String(expiresIn)],
    ['X-Amz-SignedHeaders', 'host'],
  ]
    .map(([name, value]) => `${name}=${encode(value)}`)
    .join('&');

  const request = [
    method,
    pathname,
    query,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', time, scope, sha256(request)].join('\n');

  const signingKey = [region, 's3', 'aws4_request'].reduce(
    hmac,
    hmac(`AWS4${secret}`, day),
  );
  const signature = createHmac('sha256', signingKey)
    .update(toSign)
    .digest('hex');
  return `${origin}${pathname}?${query}&X-Amz-Signature=${signature}`;
}

function signUrl(method, path, expiresIn, date = new Date()) {
  const { endpoint, bucket, key, secret } = config.storage;
  const encodedPath = path.split('/').map(encode).join('/');
  return presign({
    method,
    url: `${endpoint}/${bucket}/${encodedPath}`,
    key,
    secret,
    // Cloudflare R2 ignores the region, and "auto" is its documented value.
    region: 'auto',
    expiresIn,
    date,
  });
}

const getSignedUrl = (path, expiresIn) => signUrl('GET', path, expiresIn);

module.exports = { getSignedUrl, signUrl, presign };
