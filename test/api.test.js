import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

// The gate is read at import time, so the loopback server must exist before luma.js loads.
const seen = [];
const server = createServer((req, res) => {
  seen.push({ method: req.method, url: req.url, key: req.headers['x-api-key'] || null });
  res.setHeader('content-type', 'application/json');
  if (req.url.startsWith('/api/me')) {
    if (req.headers['x-api-key'] === 'knod_test_good') return res.end(JSON.stringify({ plan: 'Free', active: true, included: 100, overage: 0, monthUsage: 10 }));
    if (req.headers['x-api-key'] === 'knod_test_full') return res.end(JSON.stringify({ plan: 'Free', active: true, included: 100, overage: 0, monthUsage: 100 }));
    res.statusCode = 401; return res.end(JSON.stringify({ success: false, error: 'Invalid API key.' }));
  }
  if (req.url.startsWith('/api/cli-usage')) {
    if (req.headers['x-api-key'] === 'knod_test_full') { res.statusCode = 402; return res.end(JSON.stringify({ success: false, error: 'Monthly import limit reached.' })); }
    return res.end(JSON.stringify({ ok: true, plan: 'Free' }));
  }
  res.statusCode = 404; res.end('{}');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
process.env.KNOD_API_URL = `http://127.0.0.1:${server.address().port}`;
const { validateKey, reportUsage, getKey } = await import('../src/luma.js');

test('validateKey sends the key in the x-api-key header and never in the URL', async () => {
  seen.length = 0;
  const v = await validateKey('knod_test_good');
  assert.equal(v.ok, true);
  assert.equal(seen[0].key, 'knod_test_good');
  assert.ok(!seen[0].url.includes('key='), `key leaked into URL: ${seen[0].url}`);
});

test('validateKey surfaces the server error for a bad key', async () => {
  const v = await validateKey('knod_test_bad');
  assert.equal(v.ok, false);
  assert.match(v.error, /Invalid API key/);
});

test('validateKey stops a free plan that has used its allowance', async () => {
  const v = await validateKey('knod_test_full');
  assert.equal(v.ok, false);
  assert.match(v.error, /limit/i);
});

test('validateKey without a key points at signup, not a pricing anchor', async () => {
  const v = await validateKey('');
  assert.equal(v.ok, false);
  assert.match(v.error, /import\.knod\.ai\/signup/);
  assert.ok(!v.error.includes('#pricing'));
});

test('reportUsage posts with the header and returns the server reply', async () => {
  seen.length = 0;
  const r = await reportUsage('knod_test_good', 3);
  assert.equal(r.ok, true);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].key, 'knod_test_good');
  assert.match(seen[0].url, /n=3/);
  assert.ok(!seen[0].url.includes('key='));
});

test('reportUsage throws instead of silently swallowing a 402', async () => {
  await assert.rejects(() => reportUsage('knod_test_full', 1), /limit/i);
});

test('getKey trims the environment value', () => {
  process.env.KNOD_API_KEY = '  knod_test_env  ';
  assert.equal(getKey(), 'knod_test_env');
  delete process.env.KNOD_API_KEY;
});

test.after(() => server.close());
