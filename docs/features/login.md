# Feature: login and logout

- **`POST /api/auth/login`** takes `email` and `password`. Success: `200` with `user`, and a session that ends after 7 days, however much it is used.
- **`POST /api/auth/logout`** returns `204`, deletes the session row and clears the cookie. It also works when logged out.
- **`GET /api/auth/session`** returns `200` with `user` (`name`, `email`, `emailVerified`, `marketingOptIn`), or `null` when logged out. Every page uses it to draw its menu.
- **Unverified users can log in**, so the site can offer them a new link. They can't download.
- **Errors:** a wrong password and an unknown email give the same `401`, and take about the same time.
- **Security:** a new session ID on every login. The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Sessions live in Postgres, so logging out ends them on the server.
