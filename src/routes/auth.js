const express = require('express');
const { z } = require('zod');
const accounts = require('../services/account-service');
const captcha = require('../services/captcha-service');
const leakedPasswords = require('../services/leaked-password-service');
const { startSession, endSession } = require('../middleware/session');
const { currentUser, publicUser } = require('../middleware/auth');
const { parse } = require('../validate');

// Does the work after answering, so the response time can't reveal whether an
// account exists. Errors are logged, because there's no request left to fail.
function afterResponse(req, work) {
  work().catch((err) => {
    console.error(`[${req.id}] ${req.path} failed:`, err.message);
  });
}

const emailField = z
  .string('Enter your email')
  .trim()
  .toLowerCase()
  .max(254, 'Enter a valid email')
  .pipe(z.email('Enter a valid email'));

// OWASP's minimum for a password without a second login step.
const newPassword = z
  .string('Enter a password')
  .min(15, 'Use at least 15 characters')
  .max(128, 'Use at most 128 characters');

const signupBody = z.object({
  name: z
    .string('Enter your name')
    .trim()
    .min(1, 'Enter your name')
    .max(100, 'Use at most 100 characters')
    .regex(/^\P{Cc}*$/u, 'Remove the special characters'),
  email: emailField,
  password: newPassword,
  marketingOptIn: z.boolean('Must be true or false').default(false),
});

const tokenField = z.string('Missing token').min(1, 'Missing token').max(200);

// No length rules here: they would only help someone guessing passwords.
const loginBody = z.object({
  email: emailField,
  password: z
    .string('Enter your password')
    .min(1, 'Enter your password')
    .max(1000, 'Too long'),
});

function createAuthRoutes(limits) {
  const router = express.Router();

  router.post('/signup', limits.signup, async (req, res) => {
    const body = parse(signupBody, req.body);
    await leakedPasswords.check(body.password);
    // Checked last: a token works once, so a typo in the form must not use it.
    await captcha.check(req.body.captchaToken, req.ip);
    await accounts.signup(body);
    res.status(201).json({
      message: 'Account created. Check your email for a link to verify it.',
    });
  });

  router.get('/verify', async (req, res) => {
    const { token } = parse(z.object({ token: tokenField }), req.query);
    await accounts.verifyEmail(token);
    res.json({ message: 'Your email is verified.' });
  });

  router.post('/resend-verification', limits.emailLink, (req, res) => {
    const { email } = parse(z.object({ email: emailField }), req.body);
    res.json({
      message: 'If that account needs verifying, a new link is on its way.',
    });
    afterResponse(req, () => accounts.resendVerification(email));
  });

  router.post('/password-reset', limits.emailLink, (req, res) => {
    const { email } = parse(z.object({ email: emailField }), req.body);
    res.json({
      message: 'If that account exists, a reset link is on its way.',
    });
    afterResponse(req, () => accounts.requestPasswordReset(email));
  });

  router.post(
    '/password-reset/confirm',
    limits.resetConfirm,
    async (req, res) => {
      const { token, password } = parse(
        z.object({ token: tokenField, password: newPassword }),
        req.body,
      );
      await leakedPasswords.check(password);
      await accounts.resetPassword(token, password);
      res.json({ message: 'Your password is changed. You can log in now.' });
    },
  );

  router.post('/login', limits.login, async (req, res) => {
    const { email, password } = parse(loginBody, req.body);
    const userId = await accounts.login(email, password);
    await startSession(req, userId);
    res.json({ user: publicUser(await accounts.getUser(userId)) });
  });

  router.post('/logout', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });

  router.get('/session', currentUser, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  return router;
}

module.exports = { createAuthRoutes };
