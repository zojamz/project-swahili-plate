const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/requests');

function response() {
  return {
    statusCode: 0,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    end(body) { this.body = JSON.parse(body); },
  };
}

test('rejects non-POST request methods', async () => {
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
});

test('rejects missing required request fields', async () => {
  const res = response();
  await handler({ method: 'POST', body: { name: 'Demo' } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /required/);
});

test('persists a valid request and returns a demo reference', async () => {
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const oldFetch = global.fetch;
  process.env.SUPABASE_URL = 'https://demo.supabase.co';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'test-only-key';
  let saved;
  global.fetch = async (_url, options) => { saved = JSON.parse(options.body); return new Response(null, { status: 201 }); };
  try {
    const res = response();
    await handler({ method: 'POST', body: { name: 'Demo user', contact: 'demo@example.test', vehicle: 'Demo car', part: 'Brake pads' } }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(saved.demo, true);
    assert.equal(saved.status, 'New');
    assert.match(res.body.reference, /^PT-/);
  } finally {
    global.fetch = oldFetch;
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY; else process.env.SUPABASE_PUBLISHABLE_KEY = oldKey;
  }
});
