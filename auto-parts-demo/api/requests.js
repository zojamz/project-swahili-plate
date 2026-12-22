const crypto = require('node:crypto');
const { json, db } = require('./_shared');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const body = req.body || {};
    const fields = ['name', 'contact', 'vehicle', 'part'];
    if (fields.some(key => typeof body[key] !== 'string' || !body[key].trim())) return json(res, 400, { error: 'Name, contact, vehicle, and part are required.' });
    if (['name', 'contact', 'vehicle', 'part', 'vin', 'notes'].some(key => body[key] && typeof body[key] !== 'string')) return json(res, 400, { error: 'Invalid request fields.' });
    const limits = { name: 100, contact: 160, vehicle: 160, part: 180, vin: 32, notes: 1200 };
    if (Object.entries(limits).some(([key, max]) => (body[key] || '').length > max)) return json(res, 400, { error: 'One or more fields are too long.' });
    const reference = `PT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const row = {
      reference,
      name: body.name.trim(), contact: body.contact.trim(), vehicle: body.vehicle.trim(),
      vin: (body.vin || '').trim() || null, part: body.part.trim(), notes: (body.notes || '').trim() || null,
      status: 'New', demo: true,
    };
    await db('parts_requests', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    return json(res, 201, { ok: true, reference });
  } catch (error) {
    console.error('Request insert failed:', error.message);
    return json(res, 503, { error: 'Request service is unavailable. Please try again.' });
  }
};
