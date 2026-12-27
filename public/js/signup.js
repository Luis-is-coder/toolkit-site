import { api } from './api.js';
import { $ } from './dom.js';
import { handleForm } from './form.js';

const form = $('#signup');
handleForm(form, async ({ elements }) => {
  try {
    await api('POST', '/auth/signup', {
      name: elements.name.value,
      email: elements.email.value,
      password: elements.password.value,
      marketingOptIn: elements.marketingOptIn.checked,
      captchaToken: elements['cf-turnstile-response']?.value ?? '',
    });
  } catch (err) {
    // Each CAPTCHA answer works once, so get a new one after any failure.
    window.turnstile?.reset();
    throw err;
  }
  sessionStorage.setItem('email', elements.email.value);
  location.assign('/check-email');
});
