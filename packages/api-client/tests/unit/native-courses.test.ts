import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NativeAuthClient} from '../../src/auth/native-auth-client.ts';
import type {CourseDraft} from '../../src/course/types.ts';

const origin='https://api.example.invalid',id='a5d453b9-d331-4afc-817f-9198dbe9ec70';
const tokens=(n:number)=>({accessToken:'aaa.bbb.ccc'+n,refreshToken:String(n).repeat(43),expiresIn:900,refreshExpiresAt:new Date(Date.now()+86400000).toISOString()});
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status});
const draft:CourseDraft={title:'Live algebra',description:'Synthetic lesson',categoryCode:'mathematics',subjectCode:'algebra',classType:'GROUP',capacity:12,languages:['دری','日本語'],learningObjectives:['Practice equations']};

test('native course opt-in requires teacher and auth flags, HTTPS and a session',async()=>{
  let calls=0;
  const transport:typeof fetch=async()=>{calls++;return json(tokens(1));};
  for(const client of [new NativeAuthClient(origin,true,transport,true),new NativeAuthClient(origin,true,transport,false,true)]){
    await client.login('test@example.invalid','synthetic');
    assert.equal(client.coursesEnabled,false);
    await assert.rejects(client.listCourses(),{status:503});
    await assert.rejects(client.courseCategories('en'),{status:503});
    await assert.rejects(client.createCourse(draft),{status:503});
  }
  assert.equal(new NativeAuthClient('http://api.example.invalid',true,transport,true,true).coursesEnabled,false);
  const enabled=new NativeAuthClient(origin,true,transport,true,true);
  await assert.rejects(enabled.listCourses(),{status:401});
  await assert.rejects(enabled.courseSubjects('mathematics','en'),{status:401});
  assert.equal(calls,2);
});

test('native teacher course routes use bearer only, versions and strict identifiers',async()=>{
  const calls:Array<[string,string,unknown]>=[];
  const client=new NativeAuthClient(origin,true,async(input,init)=>{
    const path=String(input).slice(origin.length);
    if(path.endsWith('/login'))return json(tokens(1));
    assert.equal((init?.headers as Record<string,string>).Authorization,'Bearer '+tokens(1).accessToken);
    assert.equal(init?.credentials,'omit');assert.equal(init?.cache,'no-store');assert.equal(init?.redirect,'error');
    calls.push([path,init?.method??'GET',init?.body?JSON.parse(String(init.body)):undefined]);
    return path.endsWith('/discard')?new Response(null,{status:204}):json({id});
  },true,true);
  await client.login('test@example.invalid','synthetic');
  await client.listCourses(25);await client.courseDetail(id);await client.createCourse(draft);await client.updateCourse(id,2,draft);
  await client.submitCourse(id,3);await client.discardCourse(id,4);
  await assert.rejects(client.courseDetail('../admin'),{status:400});
  await assert.rejects(client.courseSubjects('..','en'),{status:400});
  await assert.rejects(client.listCourses(-1),{status:400});
  await assert.rejects(client.listCourses(10001),{status:400});
  assert.deepEqual(calls,[
    ['/api/v1/me/courses?limit=25&offset=25','GET',undefined],
    ['/api/v1/me/courses/'+id,'GET',undefined],
    ['/api/v1/me/courses','POST',draft],
    ['/api/v1/me/courses/'+id,'PUT',{...draft,version:2}],
    ['/api/v1/me/courses/'+id+'/submit','POST',{version:3}],
    ['/api/v1/me/courses/'+id+'/discard','POST',{version:4}],
  ]);
});

test('localized taxonomy reads follow paginated results, reject nonprogressing offsets',async()=>{
  let broken=false;const calls:string[]=[];
  const client=new NativeAuthClient(origin,true,async(input)=>{
    const path=String(input).slice(origin.length);
    if(path.endsWith('/login'))return json(tokens(1));
    calls.push(path);
    const offset=new URL(String(input)).searchParams.get('offset');
    return json({items:[{code:'math',name:'ریاضی'}],nextOffset:broken?0:offset==='0'?100:null});
  },true,true);
  await client.login('test@example.invalid','synthetic');
  assert.equal((await client.courseCategories('fa-AF')).length,2);
  assert.equal((await client.courseSubjects('mathematics','ps-AF')).length,2);
  assert.deepEqual(calls,[
    '/api/v1/me/catalog/categories?locale=fa-AF&limit=100&offset=0',
    '/api/v1/me/catalog/categories?locale=fa-AF&limit=100&offset=100',
    '/api/v1/me/catalog/categories/mathematics/subjects?locale=ps-AF&limit=100&offset=0',
    '/api/v1/me/catalog/categories/mathematics/subjects?locale=ps-AF&limit=100&offset=100',
  ]);
  broken=true;
  await assert.rejects(client.courseCategories('en'),{status:503});
});

test('course mutation is never replayed after token refresh; conflict is preserved',async()=>{
  let writes=0,refreshes=0;
  const client=new NativeAuthClient(origin,true,async(input,init)=>{
    const path=String(input);
    if(path.endsWith('/login'))return json(tokens(1));
    if(path.endsWith('/refresh')){refreshes++;return json(tokens(2));}
    if(init?.method==='POST'){writes++;return writes===1?json({},401):json({code:'STALE_COURSE',detail:'private'},409);}
    return json({id});
  },true,true);
  await client.login('test@example.invalid','synthetic');
  await assert.rejects(client.submitCourse(id,1),{status:401});
  assert.equal(writes,1);assert.equal(refreshes,1);
  await client.courseDetail(id);
  await assert.rejects(client.submitCourse(id,1),{status:409,code:'STALE_COURSE',message:'Account request failed'});
  assert.equal(writes,2);
});
