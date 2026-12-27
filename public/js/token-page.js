// Pages opened from an email: confirm an address, or unsubscribe.
import { api } from './api.js';
import { $, showNotice, takeToken } from './dom.js';

const result = $('#result');
const token = encodeURIComponent(takeToken());
try {
  const { message } = await api('GET', `${result.dataset.path}?token=${token}`);
  showNotice(result, message, 'ok');
  $('#on-success').hidden = false;
} catch (err) {
  showNotice(result, err.message);
  $('#on-failure').hidden = false;
}
