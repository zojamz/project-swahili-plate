const { json, requireAdmin } = require('../_shared');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
  if (!await requireAdmin(req, res)) return;
  return json(res, 200, { authenticated: true });
};
