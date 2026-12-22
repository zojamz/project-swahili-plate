const { json, db, requireAdmin } = require('../_shared');
module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
  const token=await requireAdmin(req, res);
  if (!token) return;
  try {
    const requests = await db('parts_requests?select=id,reference,name,contact,vehicle,vin,part,notes,status,created_at&order=created_at.desc&limit=200',{},token);
    return json(res, 200, { requests });
  } catch (error) {
    console.error('Request list failed:', error.message);
    return json(res, 503, { error: 'Could not load the request queue.' });
  }
};
