// The only file that reads process.env. Never put a value in an error message.
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

const isTest = process.env.NODE_ENV === 'test';

module.exports = {
  databaseUrl: required(isTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'),
};
