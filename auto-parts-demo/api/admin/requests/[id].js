const { json, db, requireAdmin } = require('../../_shared');
const allowed = new Set(['New', 'Checking', 'Answered', 'Closed']);
module.exports = async function handler(req, res) {
  if (req.method !== 'PATCH') return json(res, 405, { error: 'Method not allowed.' });
  const token=await requireAdmin(req, res);
  if (!token) return;
  const id = req.query?.id;
  const status = req.body?.status;
  if (!id || typeof status !== 'string' || !allowed.has(status)) return json(res, 400, { error: 'Invalid request status.' });
  try {
    const rows = await db(`parts_requests?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status }) },token);
    if (!rows.length) return json(res, 404, { error: 'Request not found.' });
    return json(res, 200, { request: rows[0] });
  } catch (error) {
    console.error('Request update failed:', error.message);
    return json(res, 503, { error: 'Could not update request.' });
  }
};
