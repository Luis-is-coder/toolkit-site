import { api } from './api.js';
import { $, safeNext } from './dom.js';
import { handleForm } from './form.js';

handleForm($('#login'), async ({ elements }) => {
  await api('POST', '/auth/login', {
    email: elements.email.value,
    password: elements.password.value,
  });
  location.assign(safeNext());
});
