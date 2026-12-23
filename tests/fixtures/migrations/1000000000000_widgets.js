// Used only by tests/database-setup.test.js, never by the real database.
exports.up = (pgm) => {
  pgm.createTable('widgets', { id: 'id' });
};

exports.down = (pgm) => {
  pgm.dropTable('widgets');
};
