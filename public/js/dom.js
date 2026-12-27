// Builds an element. Text is always set as text, never as HTML, so nothing
// from the database can run as code.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children.filter((child) => child != null));
  return node;
}

export const $ = (selector) => document.querySelector(selector);

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

export const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function showNotice(node, message, kind = 'error') {
  node.className = `notice notice-${kind}`;
  node.textContent = message;
  node.hidden = false;
}

// Only ever returns a path on this site, so ?next= can't send people away.
export function safeNext() {
  const next = new URLSearchParams(location.search).get('next');
  try {
    const url = new URL(next ?? '/', location.origin);
    if (url.origin === location.origin) return url.pathname + url.search;
  } catch {
    // Not a usable address: fall through to the home page.
  }
  return '/';
}

// Reads the token from an emailed link, then removes it from the address bar
// so it isn't left in the history or in a screenshot.
export function takeToken() {
  const token = new URLSearchParams(location.search).get('token') ?? '';
  history.replaceState(null, '', location.pathname);
  return token;
}
