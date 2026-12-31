const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const config = require('../config');
const db = require('../db');

const WEEK = 7 * 24 * 60 * 60 * 1000;
const COOKIE_NAME = 'sid';
const cookie = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProduction,
  path: '/',
};

const createSession = () =>
  session({
    // The store only calls pool.query, so it can use our wrapper.
    store: new PgStore({
      pool: { query: db.query },
      tableName: 'sessions',
      // A session ends 7 days after login, however much it is used. Without
      // this, a stolen cookie would work for as long as someone kept using it.
      disableTouch: true,
      pruneSessionInterval: config.isProduction ? 60 * 60 : false,
    }),
    name: COOKIE_NAME,
    secret: config.sessionSecret,
    resave: false,
    // No cookie until someone logs in, so no cookie banner is needed.
    saveUninitialized: false,
    cookie: { ...cookie, maxAge: WEEK },
  });

// A new ID on login stops session fixation: a session ID planted before
// login is worthless afterwards.
function startSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId;
      req.session.save((saveErr) => (saveErr ? reject(saveErr) : resolve()));
    });
  });
}

function endSession(req, res) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) return reject(err);
      res.clearCookie(COOKIE_NAME, cookie);
      resolve();
    });
  });
}

module.exports = { createSession, startSession, endSession };
