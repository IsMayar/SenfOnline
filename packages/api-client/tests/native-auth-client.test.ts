import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NativeAuthClient } from '../src/auth/native-auth-client.ts';
const origin = 'https://api.example.invalid';
const tokens = (n: number) => ({ accessToken: 'aaa.bbb.ccc' + n, refreshToken: String(n).repeat(43), expiresIn: 900, refreshExpiresAt: new Date(Date.now() + 86400000).toISOString() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
test('native opt-in and exact HTTPS origin required', async () => {
  const transport: typeof fetch = async () => { throw new Error('unexpected network'); };
  for (const url of ['http://api.example.invalid', origin + '/', origin + '/path', 'https://user@api.example.invalid']) {
    const client = new NativeAuthClient(url, true, transport);
    assert.equal(client.enabled, false);
    await assert.rejects(client.login('a@example.invalid', 'fake'), { status: 503 });
  }
  assert.equal(new NativeAuthClient(origin, false, transport).enabled, false);
});
test('serialized reads rotate only once, then logout clears the session', async () => {
  let refreshes = 0;
  const transport: typeof fetch = async (input, init) => {
    const path = String(input).slice(origin.length);
    assert.equal(init?.credentials, 'omit');
    if (path.endsWith('/login')) return json(tokens(1));
    if (path.endsWith('/refresh')) { refreshes++; assert.deepEqual(JSON.parse(String(init?.body)), { refreshToken: tokens(1).refreshToken }); return json(tokens(2)); }
    if (path.endsWith('/logout')) { assert.deepEqual(JSON.parse(String(init?.body)), { refreshToken: tokens(2).refreshToken }); return new Response(null, {status:204}); }
    return (init?.headers as Record<string,string>).Authorization === 'Bearer ' + tokens(2).accessToken ? json({id:'synthetic'}) : json({},401);
  };
  const client = new NativeAuthClient(origin, true, transport);
  await client.login('fake@example.invalid','synthetic');
  await Promise.all([client.getAccount(), client.getAccount()]);
  assert.equal(refreshes,1);
  await client.logout();
  assert.equal(client.hasSession,false);
});
test('mutations are not replayed after rotation; logout failure leaves a retryable session', async () => {
  let mutations = 0;
  const transport: typeof fetch = async (input) => {
    const path = String(input);
    if (path.endsWith('/login')) return json(tokens(1));
    if (path.endsWith('/refresh')) return json(tokens(2));
    if (path.endsWith('/logout')) return json({},503);
    mutations++; return json({},401);
  };
  const client = new NativeAuthClient(origin, true, transport);
  await client.login('fake@example.invalid','synthetic');
  await assert.rejects(client.changePassword('old','new'), { status:401 });
  assert.equal(mutations,1);
  await assert.rejects(client.logout(), { status:503 });
  assert.equal(client.hasSession,true);
});
test('an ambiguous refresh failure forgets credentials instead of replaying rotation', async () => {
  let refreshes = 0;
  const client = new NativeAuthClient(origin, true, async (input) => {
    if (String(input).endsWith('/login')) return json(tokens(1));
    if (String(input).endsWith('/refresh')) {refreshes++; throw new Error('offline');}
    return json({},401);
  });
  await client.login('fake@example.invalid','synthetic');
  await assert.rejects(client.getAccount(), {status:503});
  await assert.rejects(client.getAccount(), {status:401});
  assert.equal(refreshes,1); assert.equal(client.hasSession,false);
});
