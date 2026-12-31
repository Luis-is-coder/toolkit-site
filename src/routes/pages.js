const express = require('express');
const config = require('../config');
const { POLICY_VERSION } = require('../constants');
const catalog = require('../services/catalog-service');
const { slug } = require('../validate');
const { AppError } = require('../errors');
const { render } = require('../views');

const TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

// Pages with no data from the database: address -> view and its details.
const PAGES = {
  '/': {
    view: 'home',
    description:
      'Free, MIT-licensed toolkits for developers: seed data, configs, test suites and checklists, each one tested on a clean machine.',
    scripts: ['home'],
  },
  '/signup': {
    view: 'signup',
    title: 'Sign up',
    scripts: ['signup', TURNSTILE],
    siteKey: config.captcha.siteKey,
  },
  '/login': { view: 'login', title: 'Log in', scripts: ['login'] },
  '/check-email': {
    view: 'check-email',
    title: 'Check your email',
    scripts: ['email-request'],
  },
  '/verify-email': {
    view: 'verify-email',
    title: 'Confirm your email',
    scripts: ['token-page'],
  },
  '/forgot-password': {
    view: 'forgot-password',
    title: 'Reset your password',
    scripts: ['email-request'],
  },
  '/reset-password': {
    view: 'reset-password',
    title: 'Choose a new password',
    scripts: ['reset-password'],
  },
  '/unsubscribe': {
    view: 'unsubscribe',
    title: 'Unsubscribe',
    scripts: ['token-page'],
  },
  '/privacy': {
    view: 'privacy',
    title: 'Privacy Policy',
    description: 'What this site collects, why, and how to delete it.',
    version: POLICY_VERSION,
  },
  '/terms': {
    view: 'terms',
    title: 'Terms of Use',
    description: 'The rules for using this site and its toolkits.',
  },
  '/contact': {
    view: 'contact',
    title: 'Contact',
    description: 'How to report a problem or ask about your data.',
    contactEmail: config.contactEmail,
  },
  '/account': { view: 'account', title: 'Your account', scripts: ['account'] },
};

const router = express.Router();

for (const [address, { view, ...details }] of Object.entries(PAGES)) {
  const html = render(view, details);
  router.get(address, (_req, res) => res.send(html));
}

const formatDate = (date) =>
  date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// An address that isn't a valid slug can't exist, so it's a 404, not a 400.
function slugFrom(req) {
  const result = slug.safeParse(req.params.slug);
  if (!result.success) throw new AppError(404, 'Not found');
  return result.data;
}

router.get('/categories/:slug', async (req, res) => {
  const wanted = slugFrom(req);
  const categories = await catalog.listCategories();
  const category = categories.find((c) => c.slug === wanted);
  if (!category) throw new AppError(404, 'Category not found');
  res.send(
    render('category', {
      title: category.title,
      description: category.description,
      scripts: ['category'],
      heading: category.title,
      summary: category.description,
    }),
  );
});

router.get('/toolkits/:slug', async (req, res) => {
  const toolkit = await catalog.getToolkit(slugFrom(req));
  res.send(
    render('toolkit', {
      ...toolkit,
      description: toolkit.summary,
      scripts: ['toolkit'],
      heading: toolkit.title,
      testedOn: formatDate(toolkit.testedAt),
      size: formatSize(toolkit.sizeBytes),
      changelog: toolkit.changelog || 'First version.',
    }),
  );
});

module.exports = router;
