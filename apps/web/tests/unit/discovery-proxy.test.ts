import assert from 'node:assert/strict';
import {test} from 'node:test';
import {allowedPath,validatedProxyQuery} from '../../src/server/api/api-proxy-policy.ts';
import {GET,POST} from '../../src/app/api/senf/[...path]/route.ts';
import {discoveryWebEnabled} from '../../src/server/config/discovery-route-policy.ts';

const root='auth/web/me/discovery/',course=root+'courses',teacher=root+'teachers',catalog='auth/web/me/catalog/categories';
const id='12345678-0000-0000-0000-000000000001',origin='https://staging.example.invalid';
test('discovery is independent, read-only and exact; cannot enable owner or staff paths',()=>{
  assert.equal(allowedPath(course,'GET',true,true,true),false);
  assert.equal(allowedPath(course,'GET',false,false,false,true),true);
  assert.equal(allowedPath(teacher+'/'+id,'GET',false,false,false,true),true);
  assert.equal(allowedPath(catalog+'/mathematics/subjects','GET',false,false,false,true),true);
  for(const p of [course,teacher,course+'/'+id,catalog])assert.equal(allowedPath(p,'POST',false,false,false,true),false);
  for(const p of [course+'/../'+id,teacher+'/not-uuid',course+'/'+id+'/submit','me/discovery/courses','auth/web/me/courses','auth/web/admin/courses'])assert.equal(allowedPath(p,'GET',false,false,false,true),false);
});
test('discovery query canonicalization supports Unicode literal search and bounded filters',()=>{
  const canonical=validatedProxyQuery(course,'GET',new URLSearchParams({q:'ریاضی %',language:'日本語',category:'mathematics',subject:'algebra',classType:'GROUP',teacherId:id,locale:'fa-AF',limit:'05',offset:'010',sort:'title'}));
  assert.ok(canonical);const p=new URLSearchParams(canonical.slice(1));
  assert.equal(p.get('q'),'ریاضی %');assert.equal(p.get('language'),'日本語');assert.equal(p.get('offset'),'10');assert.equal(p.get('limit'),'5');
  assert.equal(validatedProxyQuery(teacher+'/'+id,'GET',new URLSearchParams('locale=ar')),'?locale=ar');
  for(const q of ['limit=51','limit=0','offset=-1','offset=10001','q=a&q=b','locale=fr','subject=algebra','category=../a','classType=OTHER','sort=price','teacherId=wrong','token=secret','q='+('x'.repeat(121))])assert.equal(validatedProxyQuery(course,'GET',new URLSearchParams(q)),null,q);
  assert.equal(validatedProxyQuery(teacher,'GET',new URLSearchParams('sort=title')),null);
  assert.equal(validatedProxyQuery(teacher+'/'+id,'GET',new URLSearchParams('limit=25')),null);
  assert.equal(validatedProxyQuery(course,'POST',new URLSearchParams()),null);
});
test('live discovery proxy honors flags, only forwards canonical query and allowed cookies',async t=>{
  const config={SENF_WEB_AUTH_ENABLED:'true',SENF_WEB_DISCOVERY_ENABLED:'true',SENF_WEB_ORIGIN:origin,SENF_API_ORIGIN:'http://localhost:8080',SENF_WEB_TEACHER_ENABLED:'false',SENF_WEB_COURSES_ENABLED:'false'};
  const old=Object.fromEntries(Object.keys(config).map(key=>[key,process.env[key]])),oldFetch=globalThis.fetch;
  t.after(()=>{globalThis.fetch=oldFetch;for(const [key,value] of Object.entries(old)){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
  Object.assign(process.env,config);
  const calls:{url:string;init?:RequestInit}[]=[];
  globalThis.fetch=async(url,init)=>{calls.push({url:String(url),init});return new Response('{"items":[],"nextOffset":null,"stagingOnly":true,"publicVisible":false}',{headers:{'Content-Type':'application/json'}});};
  const context=(path:string)=>({params:Promise.resolve({path:path.split('/')})});
  const request=(path:string,method='GET')=>new Request(origin+'/api/senf/'+path,{method,headers:{Cookie:'__Host-senf-access=synthetic; other=ignore',Authorization:'Bearer ignore'}});
  process.env.SENF_WEB_DISCOVERY_ENABLED='false';
  assert.equal(discoveryWebEnabled(),false);assert.equal((await GET(request(course),context(course))).status,404);
  process.env.SENF_WEB_DISCOVERY_ENABLED='true';assert.equal(discoveryWebEnabled(),true);
  process.env.SENF_WEB_AUTH_ENABLED='false';assert.equal(discoveryWebEnabled(),false);assert.equal((await GET(request(course),context(course))).status,503);
  process.env.SENF_WEB_AUTH_ENABLED='true';
  assert.equal((await POST(request(course,'POST'),context(course))).status,404);
  assert.equal((await GET(request(course+'?limit=51'),context(course))).status,400);
  assert.equal(calls.length,0);
  const response=await GET(request(course+'?locale=ps-AF&language=Dari&limit=5'),context(course));
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(calls[0]?.url,'http://localhost:8080/api/v1/'+course+'?locale=ps-AF&language=Dari&sort=newest&limit=5&offset=0');
  const headers=new Headers(calls[0]?.init?.headers);assert.equal(headers.get('cookie'),'__Host-senf-access=synthetic');assert.equal(headers.get('authorization'),null);
});
