const { json } = require('../_shared');
module.exports = function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  res.setHeader('Set-Cookie', 'partly_admin=; HttpOnly; Secure; SameSite=Lax; Path=/api/admin; Max-Age=0');
  return json(res, 200, { ok: true });
};
