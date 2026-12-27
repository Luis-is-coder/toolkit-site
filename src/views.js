const { readdirSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { escapeHtml } = require('./escape-html');

const SITE_NAME = 'Developer Toolkits';
const ROOT = path.join(__dirname, '..', 'views');

// Read once at startup, so a missing page stops the app from starting.
const views = Object.fromEntries(
  readdirSync(ROOT).map((file) => [
    path.basename(file, '.html'),
    readFileSync(path.join(ROOT, file), 'utf8'),
  ]),
);

// {{name}} is escaped. {{{name}}} is HTML that this file made itself.
const fill = (template, values) =>
  template.replace(/\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g, (_match, raw, name) =>
    raw ? values[raw] : escapeHtml(values[name]),
  );

function render(view, { title, description = '', scripts = [], ...values }) {
  return fill(views.layout, {
    title: title ? `${title} | ${SITE_NAME}` : SITE_NAME,
    description,
    scripts: scripts
      .map((src) =>
        src.startsWith('https:')
          ? `<script src="${src}" async defer></script>`
          : `<script type="module" src="/js/${src}.js"></script>`,
      )
      .join('\n    '),
    body: fill(views[view], values),
  });
}

module.exports = { render };
