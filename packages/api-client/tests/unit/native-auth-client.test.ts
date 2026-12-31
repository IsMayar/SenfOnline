import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NativeAuthClient } from '../../src/auth/native-auth-client.ts';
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

const draft={headline:'Synthetic teacher',biography:'Synthetic biography',qualificationsSummary:'Synthetic qualification',yearsExperience:0,subjects:['ریاضی'],languages:['دری','日本語']};
test('native teacher operations require independent flag, HTTPS and valid session',async()=>{
  let requests=0;
  const transport:typeof fetch=async()=>{requests++;return json(tokens(1));};
  const disabled=new NativeAuthClient(origin,true,transport);
  await disabled.login('fake@example.invalid','synthetic');
  await assert.rejects(disabled.teacherApplication(),{status:503});
  await assert.rejects(disabled.createTeacherApplication(),{status:503});
  await assert.rejects(disabled.saveTeacherApplication(draft,0),{status:503});
  await assert.rejects(disabled.submitTeacherApplication(0),{status:503});
  await assert.rejects(disabled.withdrawTeacherApplication(0),{status:503});
  await assert.rejects(disabled.teacherProfile(),{status:503});
  assert.equal(requests,1);
  const enabled=new NativeAuthClient(origin,true,transport,true);
  await assert.rejects(enabled.teacherApplication(),{status:401});
  assert.equal(requests,1);
  assert.equal(new NativeAuthClient('http://api.example.invalid',true,transport,true).teacherEnabled,false);
});
test('native teacher requests use only exact owner routes, bearer and versions',async()=>{
  const calls:Array<{path:string;method:string;body:unknown}>=[];
  const client=new NativeAuthClient(origin,true,async(input,init)=>{
    const path=String(input).slice(origin.length);
    if(path.endsWith('/login'))return json(tokens(1));
    const headers=init?.headers as Record<string,string>;
    assert.equal(headers.Authorization,'Bearer '+tokens(1).accessToken);
    assert.equal(init?.credentials,'omit');
    assert.equal(init?.redirect,'error');
    calls.push({path,method:init?.method??'GET',body:init?.body?JSON.parse(String(init.body)):undefined});
    if(calls.length===1)return json({code:'APPLICATION_NOT_FOUND',detail:'private upstream text'},404);
    return json({id:'synthetic'});
  },true);
  await client.login('fake@example.invalid','synthetic');
  await assert.rejects(client.teacherApplication(),{status:404,code:'APPLICATION_NOT_FOUND',message:'Account request failed'});
  await client.createTeacherApplication();
  await client.saveTeacherApplication(draft,0);
  await client.submitTeacherApplication(1);
  await client.withdrawTeacherApplication(2);
  await client.teacherProfile();
  assert.deepEqual(calls,[
    {path:'/api/v1/me/teacher-application',method:'GET',body:undefined},
    {path:'/api/v1/me/teacher-application',method:'POST',body:{}},
    {path:'/api/v1/me/teacher-application',method:'PUT',body:{...draft,version:0}},
    {path:'/api/v1/me/teacher-application/submit',method:'POST',body:{version:1}},
    {path:'/api/v1/me/teacher-application/withdraw',method:'POST',body:{version:2}},
    {path:'/api/v1/me/teacher-profile',method:'GET',body:undefined}
  ]);
});
test('teacher mutation is never replayed after refresh, forbidden and stale errors are retained',async()=>{
  let writes=0,reads=0;
  const client=new NativeAuthClient(origin,true,async(input,init)=>{
    const path=String(input);
    if(path.endsWith('/login'))return json(tokens(1));
    if(path.endsWith('/refresh'))return json(tokens(2));
    if(path.endsWith('/teacher-profile'))return json({code:'FORBIDDEN'},403);
    if(init?.method==='PUT'){writes++;return writes===1?json({},401):json({code:'STALE_APPLICATION'},409);}
    reads++;return json({id:'synthetic'});
  },true);
  await client.login('fake@example.invalid','synthetic');
  await assert.rejects(client.saveTeacherApplication(draft,0),{status:401});
  assert.equal(writes,1);
  assert.equal(client.hasSession,true);
  await client.teacherApplication();assert.equal(reads,1);
  await assert.rejects(client.saveTeacherApplication(draft,0),{status:409,code:'STALE_APPLICATION'});
  await assert.rejects(client.teacherProfile(),{status:403});
  assert.equal(writes,2);
});
