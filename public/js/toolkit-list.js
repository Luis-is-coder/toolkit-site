import { el, formatDate } from './dom.js';

export function toolkitList(toolkits) {
  return el(
    'ul',
    { className: 'rows' },
    ...toolkits.map((toolkit) =>
      el(
        'li',
        {},
        el(
          'h3',
          {},
          el('a', {
            href: `/toolkits/${toolkit.slug}`,
            textContent: toolkit.title,
          }),
        ),
        el(
          'div',
          { className: 'meta' },
          el('span', { textContent: `Version ${toolkit.version}` }),
          el('span', { textContent: `Tested ${formatDate(toolkit.testedAt)}` }),
        ),
        el('p', { textContent: toolkit.summary }),
      ),
    ),
  );
}
