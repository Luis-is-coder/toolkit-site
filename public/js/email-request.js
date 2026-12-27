// The two forms that only ask for an email: resend a link, or reset.
import { api, getUser } from './api.js';
import { $ } from './dom.js';
import { handleForm } from './form.js';

const form = $('#email-request');
handleForm(form, async ({ elements }) => {
  const { message } = await api('POST', form.dataset.path, {
    email: elements.email.value,
  });
  return message;
});

const user = await getUser().catch(() => null);
form.elements.email.value ||=
  sessionStorage.getItem('email') ?? user?.email ?? '';
