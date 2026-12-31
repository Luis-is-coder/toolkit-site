import { api } from './api.js';
import { $, el } from './dom.js';
import { toolkitList } from './toolkit-list.js';

const SVG = 'http://www.w3.org/2000/svg';

function icon(slug) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `/icons.svg#${slug}`);
  svg.append(use);
  return svg;
}

const countText = (n) =>
  n === 0 ? 'Not stocked yet' : `${n} ${n === 1 ? 'toolkit' : 'toolkits'}`;

function tile({ slug, title, description, toolkitCount }) {
  return el(
    'li',
    { className: toolkitCount ? '' : 'is-empty' },
    el(
      'a',
      { href: `/categories/${slug}` },
      icon(slug),
      el('h3', { textContent: title }),
      el('p', { textContent: description }),
      el('p', { className: 'count', textContent: countText(toolkitCount) }),
    ),
  );
}

try {
  const [{ categories }, { toolkits }] = await Promise.all([
    api('GET', '/categories'),
    api('GET', '/toolkits'),
  ]);
  $('#board').replaceChildren(...categories.map(tile));
  if (toolkits.length) {
    $('#newest').append(toolkitList(toolkits.slice(0, 3)));
    $('#newest').hidden = false;
  }
} catch (err) {
  $('#board').replaceChildren(el('li', { textContent: err.message }));
}
