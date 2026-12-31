import { api } from './api.js';
import { $, el, formatDate, showNotice } from './dom.js';
import { handleForm } from './form.js';

function downloadRow({ title, slug, version, downloadedAt }) {
  return el(
    'li',
    {},
    el(
      'h3',
      {},
      slug ? el('a', { href: `/toolkits/${slug}`, textContent: title }) : title,
    ),
    el(
      'div',
      { className: 'meta' },
      el('span', { textContent: `Version ${version}` }),
      el('span', { textContent: formatDate(downloadedAt) }),
    ),
  );
}

try {
  const [{ user }, { downloads }] = await Promise.all([
    api('GET', '/me'),
    api('GET', '/me/downloads'),
  ]);
  $('#who').textContent = `${user.name}, ${user.email}`;
  $('#unverified').hidden = user.emailVerified;
  $('#marketing').checked = user.marketingOptIn;
  if (downloads.length) {
    $('#downloads').replaceChildren(
      el('ul', { className: 'rows' }, ...downloads.map(downloadRow)),
    );
  }
  $('#account').hidden = false;
} catch (err) {
  if (err.status === 401) location.replace('/login?next=/account');
  else showNotice($('#page-notice'), err.message);
}

$('#marketing').addEventListener('change', async ({ target }) => {
  target.disabled = true;
  const notice = $('#marketing-notice');
  try {
    await api('PATCH', '/me', { marketingOptIn: target.checked });
    showNotice(
      notice,
      target.checked
        ? "Saved. We'll email you about new toolkits."
        : "Saved. You won't get these emails.",
      'ok',
    );
  } catch (err) {
    target.checked = !target.checked;
    showNotice(notice, err.message);
  }
  target.disabled = false;
});

handleForm($('#delete-account'), async ({ elements }) => {
  await api('DELETE', '/me', { confirm: elements.confirm.value });
  location.assign('/');
});
