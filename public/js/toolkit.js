import { api, getUser } from './api.js';
import { $, el, formatDate, formatSize, showNotice } from './dom.js';

const slug = location.pathname.split('/').pop();
const action = $('#action');

async function download(event) {
  const button = event.target;
  button.disabled = true;
  try {
    const { url } = await api('POST', `/toolkits/${slug}/download`);
    showNotice($('#notice'), 'Your download has started.', 'ok');
    location.assign(url);
  } catch (err) {
    showNotice($('#notice'), err.message);
  }
  button.disabled = false;
}

function drawAction(user) {
  const next = encodeURIComponent(location.pathname);
  if (!user) {
    action.replaceChildren(
      el('a', {
        className: 'button',
        href: `/signup?next=${next}`,
        textContent: 'Sign up to download',
      }),
    );
  } else if (!user.emailVerified) {
    action.replaceChildren(
      el('a', {
        className: 'button',
        href: '/check-email',
        textContent: 'Verify your email',
      }),
    );
  } else {
    const button = el('button', {
      className: 'button',
      type: 'button',
      textContent: 'Download',
    });
    button.addEventListener('click', download);
    action.replaceChildren(button);
  }
}

function drawToolkit(toolkit) {
  const facts = [
    ['Version', toolkit.version],
    ['Tested with', toolkit.testedWith],
    ['Tested on', formatDate(toolkit.testedAt)],
    ['Licence', toolkit.licence],
    ['Size', formatSize(toolkit.sizeBytes)],
  ];
  $('#facts').replaceChildren(
    ...facts.flatMap(([name, value]) => [
      el('dt', { textContent: name }),
      el('dd', { textContent: value }),
    ]),
    el('dt', { textContent: 'SHA-256 checksum' }),
    el('dd', { className: 'hash', textContent: toolkit.sha256 }),
  );
  $('#proof').replaceChildren(
    el('img', {
      className: 'proof',
      src: toolkit.screenshotUrl,
      alt: `Result of testing ${toolkit.title} ${toolkit.version}`,
      loading: 'lazy',
    }),
  );
  $('#readme').textContent = toolkit.readme;
  $('#file-tree').textContent = toolkit.fileTree;
  $('#changelog').textContent = toolkit.changelog || 'First version.';
}

try {
  const [{ toolkit }, user] = await Promise.all([
    api('GET', `/toolkits/${slug}`),
    getUser(),
  ]);
  drawToolkit(toolkit);
  drawAction(user);
} catch (err) {
  showNotice($('#notice'), err.message);
}
