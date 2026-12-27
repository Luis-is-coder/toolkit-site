import { api, getUser } from './api.js';
import { $, el, showNotice } from './dom.js';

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

try {
  drawAction(await getUser());
} catch (err) {
  showNotice($('#notice'), err.message);
}
