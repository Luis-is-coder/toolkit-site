const config = require('./config');
const { createApp } = require('./app');

const server = createApp().listen(config.port, (err) => {
  if (err) throw err;
  console.log(`Listening on port ${config.port}`);
});

// Hosts send SIGTERM on every deploy: finish open requests, then exit.
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
