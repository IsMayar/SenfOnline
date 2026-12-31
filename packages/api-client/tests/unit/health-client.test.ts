import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkHealth } from '../../src/index.ts';

test('valid health response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ status: 'UP' })));
  assert.deepEqual(await checkHealth('http://localhost:8080'), { status: 'UP' });
});
test('reject non-success health response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('unavailable', { status: 503 }));
  await assert.rejects(checkHealth('http://localhost:8080'), /503/);
});
test('reject unexpected response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ status: 'DOWN' })));
  await assert.rejects(checkHealth('http://localhost:8080'), /Unexpected/);
});
