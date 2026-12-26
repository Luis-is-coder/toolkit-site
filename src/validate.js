const { z } = require('zod');
const { AppError } = require('./errors');

const slug = z
  .string('Must be a slug')
  .max(100, 'Too long')
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Must be a slug');

// Returns the parsed data, or throws a 400 with one message per field.
function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) {
    fields[issue.path[0] ?? 'form'] ??= issue.message;
  }
  throw new AppError(400, 'Please check the highlighted fields', fields);
}

module.exports = { parse, slug };
