import { api } from './api.js';
import { $, takeToken } from './dom.js';
import { handleForm } from './form.js';

const token = takeToken();
handleForm($('#reset'), async (form) => {
  const { message } = await api('POST', '/auth/password-reset/confirm', {
    token,
    password: form.elements.password.value,
  });
  form.reset();
  $('#after-reset').hidden = false;
  return message;
});
