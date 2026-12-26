const accounts = require('../services/account-service');
const { AppError } = require('../errors');

// Sets req.user, or null. Read from the database on every request, so a
// deleted account stops working at once.
async function currentUser(req, _res, next) {
  req.user = req.session.userId
    ? await accounts.getUser(req.session.userId)
    : null;
  next();
}

function rejectVisitors(req, _res, next) {
  next(req.user ? undefined : new AppError(401, 'Please log in first'));
}

// The only user data that is ever sent to the browser.
function publicUser(user) {
  if (!user) return null;
  const { name, email, emailVerified, marketingOptIn } = user;
  return { name, email, emailVerified, marketingOptIn };
}

module.exports = {
  currentUser,
  requireUser: [currentUser, rejectVisitors],
  publicUser,
};
