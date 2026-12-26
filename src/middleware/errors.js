const { AppError } = require('../errors');

const BODY_ERRORS = {
  'entity.too.large': [413, 'The request is too large'],
  'entity.parse.failed': [400, 'The request body is not valid JSON'],
};

function toAppError(err) {
  if (err instanceof AppError) return err;
  const [status, message] = BODY_ERRORS[err?.type] ?? [];
  if (status) return new AppError(status, message);
  // Other 4xx errors from Express itself, such as a badly encoded URL.
  if (err?.status >= 400 && err.status < 500) {
    return new AppError(err.status, 'The request is not valid');
  }
  return null;
}

function notFound(_req, _res, next) {
  next(new AppError(404, 'Not found'));
}

// Express recognises an error handler by its four parameters.
function errorHandler(err, req, res, next) {
  const known = toAppError(err);
  if (!known) {
    // The path only: a query string can hold a token.
    console.error(
      `[${req.id}] ${req.method} ${req.path} failed:`,
      err?.stack ?? err,
    );
  }
  if (res.headersSent) return next(err);

  res.status(known?.status ?? 500).json({
    error: {
      message: known?.message ?? 'Something went wrong. Please try again.',
      requestId: req.id,
      ...(known?.fields && { fields: known.fields }),
    },
  });
}

module.exports = { notFound, errorHandler };
