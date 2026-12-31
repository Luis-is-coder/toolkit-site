const { createHash } = require('node:crypto');

// Replaces fetch in every test, so nothing contacts a real service.
const outbox = [];
const network = { emailDown: false, captchaDown: false, leaksDown: false };
// The one password that the fake leak list knows.
const LEAKED_PASSWORD = 'password123456789';
const leakCalls = [];

global.fetch = async (url, options) => {
  if (url === 'https://api.resend.com/emails') {
    if (network.emailDown) return new Response('{}', { status: 500 });
    outbox.push(JSON.parse(options.body));
    return Response.json({ id: 'test' });
  }
  if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
    if (network.captchaDown) throw new Error('Cloudflare is down');
    return Response.json({ success: options.body.get('response') === 'human' });
  }
  if (url.startsWith('https://api.pwnedpasswords.com/range/')) {
    leakCalls.push({ url, options });
    if (network.leaksDown) throw new Error('The leak list is down');
    const sha1 = createHash('sha1').update(LEAKED_PASSWORD).digest('hex');
    const [prefix, suffix] = [sha1.slice(0, 5), sha1.slice(5)];
    const padding = `${'0'.repeat(35)}:0`;
    return new Response(
      url.toLowerCase().endsWith(`/${prefix}`)
        ? `${padding}\r\n${suffix.toUpperCase()}:42`
        : padding,
    );
  }
  throw new Error(`Unexpected network call to ${url}`);
};

global.outbox = outbox;
global.network = network;
global.leakCalls = leakCalls;
global.LEAKED_PASSWORD = LEAKED_PASSWORD;
