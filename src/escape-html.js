const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (char) => ENTITIES[char]);

module.exports = { escapeHtml };
