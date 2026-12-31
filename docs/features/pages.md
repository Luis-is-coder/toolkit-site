# Feature: web pages

- **Browse:** `/`, `/categories/:slug`, `/toolkits/:slug`. The server writes the text of category and toolkit pages into the HTML, so links preview properly and nothing jumps while loading. An unknown category or toolkit gives a real `404` page.
- **Accounts:** `/signup`, `/check-email`, `/verify-email`, `/login`, `/forgot-password`, `/reset-password`, `/account`, `/unsubscribe`.
- **Legal:** `/privacy`, `/terms`, `/contact`. When the Privacy Policy changes, raise `POLICY_VERSION` in `src/constants.js`.
- **The download button has three states:** "Sign up to download" (logged out), "Verify your email" (not verified) and "Download". The server checks again on every download.
- **Signup:** the "Email me when new toolkits or Pro versions launch" box starts unticked.
- **Errors:** each one appears next to its field, and what was typed stays there. Buttons are disabled while a request runs.
- **Error pages:** browsers get an HTML `404` or `500` page. `/api` always answers in JSON.
- **Security:** database text is only ever set as text, never as HTML. The content security policy allows scripts from this site and Cloudflare Turnstile only. `?next=` accepts paths on this site only. Tokens from emailed links are removed from the address bar.
- **Accessibility:** works from 375 px wide, by keyboard, and with every input labelled.
- **No framework and no build step:** plain HTML, CSS and JavaScript modules. `views/` holds page bodies, and `views/layout.html` wraps them.
