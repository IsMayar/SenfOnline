import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET, POST, PUT } from '../../src/app/api/senf/[...path]/route.ts';

const origin='https://staging.example.invalid';
const upstream='http://localhost:8080';
const queue='auth/web/admin/teacher-applications';
const application='auth/web/me/teacher-application';
const id='00000000-0000-0000-0000-000000000001';
const csrf='synthetic-csrf';
const context=(path:string)=>({params:Promise.resolve({path:path.split('/')})});
const config={
  SENF_WEB_AUTH_ENABLED:'true',
  SENF_WEB_TEACHER_ENABLED:'true',
  SENF_WEB_TEACHER_ADMIN_ENABLED:'true',
  SENF_WEB_ORIGIN:origin,
  SENF_API_ORIGIN:upstream,
};
function req(path:string,method='GET',body?:string,headers:Record<string,string>={}){
  return new Request(origin+'/api/senf/'+path,{method,headers,body});
}

test('actual proxy enforces feature gates, exact origin, routes, payload bounds and cookie-only transport',async(t)=>{
  const oldEnv=Object.fromEntries(Object.keys(config).map(k=>[k,process.env[k]]));
  const oldFetch=globalThis.fetch;
  t.after(()=>{
    globalThis.fetch=oldFetch;
    for(const [key,value] of Object.entries(oldEnv)) if(value===undefined)delete process.env[key];else process.env[key]=value;
  });
  Object.assign(process.env,config);
  const sent:Array<{url:string;init:RequestInit}>=[];
  globalThis.fetch=async(input,init)=>{
    sent.push({url:String(input),init:init??{}});
    const out=new Headers({'Content-Type':'application/json','Cache-Control':'public,max-age=3600'});
    out.append('Set-Cookie','__Host-senf-access=synthetic; Path=/; Secure; HttpOnly; SameSite=Strict');
    out.append('Set-Cookie','tracking=discard; Path=/; Secure; HttpOnly; SameSite=Strict');
    return new Response(JSON.stringify({status:'SUBMITTED'}),{status:200,headers:out});
  };
  process.env.SENF_WEB_TEACHER_ADMIN_ENABLED='false';
  assert.equal((await GET(req(queue),context(queue))).status,404);
  process.env.SENF_WEB_TEACHER_ENABLED='false';
  assert.equal((await GET(req(application),context(application))).status,404);
  Object.assign(process.env,config);
  assert.equal((await GET(req('me/teacher-application'),context('me/teacher-application'))).status,404);
  assert.equal((await GET(req(queue+'?status=APPROVED&status=REJECTED'),context(queue))).status,400);
  assert.equal((await GET(req(queue+'/'+id+'?token=secret'),context(queue+'/'+id))).status,400);
  assert.equal((await POST(req(queue+'/'+id+'/decision','POST','{}',{'Content-Type':'application/json',Origin:'https://evil.example.invalid'}),context(queue+'/'+id+'/decision'))).status,403);
  assert.equal((await POST(req(application+'/submit','POST','{}',{'Content-Type':'text/plain',Origin:origin}),context(application+'/submit'))).status,415);
  assert.equal((await PUT(req(application,'PUT',JSON.stringify({biography:'x'.repeat(66000)}),{'Content-Type':'application/json',Origin:origin}),context(application))).status,413);
  assert.equal(sent.length,0);

  const response=await GET(req(queue+'?limit=25&status=APPROVED&offset=50','GET',undefined,{
    Cookie:'tracking=ignore; __Host-senf-access=synthetic',Authorization:'Bearer never-forward', 'X-Forwarded-For':'spoofed',
  }),context(queue));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(response.headers.getSetCookie(),['__Host-senf-access=synthetic; Path=/; Secure; HttpOnly; SameSite=Strict']);
  assert.equal(sent[0]?.url,upstream+'/api/v1/'+queue+'?status=APPROVED&limit=25&offset=50');
  const forwarded=new Headers(sent[0]?.init.headers);
  assert.equal(forwarded.get('cookie'),'__Host-senf-access=synthetic');
  assert.equal(forwarded.get('authorization'),null);
  assert.equal(forwarded.get('x-forwarded-for'),null);
  assert.equal(sent[0]?.init.redirect,'manual');

  const path=queue+'/'+id+'/decision', decision={version:2,decision:'APPROVED',reason:'QUALIFICATIONS_ACCEPTED',mfaCode:'000000'};
  const allowed=await POST(req(path,'POST',JSON.stringify(decision),{Origin:origin,'Content-Type':'application/json','X-XSRF-TOKEN':csrf,Cookie:'__Host-senf-access=synthetic'}),context(path));
  assert.equal(allowed.status,200);
  assert.deepEqual(JSON.parse(String(sent[1]?.init.body)),decision);
  const mutationHeaders=new Headers(sent[1]?.init.headers);
  assert.equal(mutationHeaders.get('origin'),origin);
  assert.equal(mutationHeaders.get('x-xsrf-token'),csrf);

  globalThis.fetch=async()=>new Response(null,{status:302,headers:{Location:'https://untrusted.example.invalid'}});
  assert.equal((await GET(req(queue),context(queue))).status,502);
});
