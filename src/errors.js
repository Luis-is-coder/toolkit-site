// An error that is safe to show to the client. Anything else becomes a 500.
class AppError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

module.exports = { AppError };
