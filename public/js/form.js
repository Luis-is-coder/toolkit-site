import { showNotice } from './dom.js';

function setError(form, name, message) {
  const input = form.elements[name];
  const text = form.querySelector(`[data-error="${name}"]`);
  if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
  if (text) {
    text.textContent = message ?? '';
    text.hidden = !message;
  }
  return Boolean(input || text);
}

// Sends a form through `submit(form)`. Shows each error next to its field,
// keeps what was typed, and blocks double clicks while a request is running.
export function handleForm(form, submit) {
  const button = form.querySelector('button[type="submit"]');
  const notice = form.querySelector('[data-notice]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    notice.hidden = true;
    form
      .querySelectorAll('[data-error]')
      .forEach((node) => setError(form, node.dataset.error, null));

    try {
      const message = await submit(form);
      if (message) showNotice(notice, message, 'ok');
    } catch (err) {
      const names = Object.keys(err.fields ?? {});
      const shown = names.filter((n) => setError(form, n, err.fields[n]));
      if (!shown.length) showNotice(notice, err.message);
      form.querySelector('[aria-invalid="true"]')?.focus();
    }
    button.disabled = false;
  });
}
