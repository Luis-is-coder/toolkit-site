const config = require('../config');
const { LIFETIME_MINUTES } = require('./token-service');

const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );

// The only function that talks to the email provider (Resend).
async function send({ to, subject, text, html }) {
  // Local development without an account: show the email in the terminal.
  if (!config.isProduction && config.email.apiKey.startsWith('fake-')) {
    console.log(`\n--- Email to ${to}: ${subject} ---\n${text}\n---\n`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.email.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: config.email.from, to, subject, text, html }),
    signal: AbortSignal.timeout(10_000),
  });
  // The status only: the provider's reply can repeat the address.
  if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
}

function sendLink({ user, subject, intro, button, url, note }) {
  return send({
    to: user.email,
    subject,
    text: `Hi ${user.name},\n\n${intro}\n\n${url}\n\n${note}\n`,
    html: `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,sans-serif;color:#1c2330">
<div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border-radius:8px">
<p>Hi ${escapeHtml(user.name)},</p>
<p>${escapeHtml(intro)}</p>
<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 20px;background:#1f4fd8;color:#ffffff;border-radius:6px;text-decoration:none">${escapeHtml(button)}</a></p>
<p style="font-size:14px;color:#5a6474">${escapeHtml(note)}</p>
</div></body></html>`,
  });
}

function sendVerification(user, token) {
  return sendLink({
    user,
    subject: 'Verify your email',
    intro: 'Please confirm your email address to start downloading toolkits.',
    button: 'Verify my email',
    url: `${config.siteUrl}/verify-email?token=${token}`,
    note: `This link works once and expires in ${LIFETIME_MINUTES.verify_email} minutes. If you didn't sign up, ignore this email.`,
  });
}

function sendPasswordReset(user, token) {
  return sendLink({
    user,
    subject: 'Reset your password',
    intro: 'Use this link to choose a new password.',
    button: 'Choose a new password',
    url: `${config.siteUrl}/reset-password?token=${token}`,
    note: `This link works once and expires in ${LIFETIME_MINUTES.reset_password} minutes. If you didn't ask for it, ignore this email and your password stays the same.`,
  });
}

module.exports = { sendVerification, sendPasswordReset };
