import { api } from './api.js';
import { $, el } from './dom.js';
import { toolkitList } from './toolkit-list.js';

const slug = location.pathname.split('/').pop();
try {
  const { toolkits } = await api('GET', `/toolkits?category=${slug}`);
  $('#toolkits').replaceChildren(
    toolkits.length
      ? toolkitList(toolkits)
      : el(
          'p',
          { className: 'empty' },
          'Nothing here yet. The first toolkit is still being tested. ',
          el('a', { href: '/', textContent: 'See the other categories' }),
        ),
  );
} catch (err) {
  $('#toolkits').replaceChildren(el('p', { textContent: err.message }));
}
