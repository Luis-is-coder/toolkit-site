// Replaces fetch in every test, so nothing contacts a real service.
const outbox = [];
const network = { emailDown: false };

global.fetch = async (url, options) => {
  if (url === 'https://api.resend.com/emails') {
    if (network.emailDown) return new Response('{}', { status: 500 });
    outbox.push(JSON.parse(options.body));
    return Response.json({ id: 'test' });
  }
  throw new Error(`Unexpected network call to ${url}`);
};

global.outbox = outbox;
global.network = network;
