// Runs on every page: draws the menu for visitors or logged-in users.
import { api, getUser } from './api.js';
import { $ } from './dom.js';

const user = await getUser().catch(() => null);
if (user) {
  $('#menu-visitor').hidden = true;
  $('#menu-user').hidden = false;
}

$('#log-out').addEventListener('click', async (event) => {
  event.target.disabled = true;
  await api('POST', '/auth/logout').catch(() => {});
  location.assign('/');
});
