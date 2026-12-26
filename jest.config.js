module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  globalSetup: '<rootDir>/tests/helpers/global-setup.js',
  setupFiles: ['<rootDir>/tests/helpers/env.js'],
  // server.js only starts the app; startup is tested in a child process.
  collectCoverageFrom: ['src/**/*.js', '!src/server.js'],
};
