import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { allowedPath, validatedProxyQuery } from '../../src/server/api/api-proxy-policy.ts';
import { availableActions, validAction } from '../../src/features/teacher-administration/lib/review-actions.ts';
import type { TeacherReviewDetail, TeacherActivation } from '@senfonline/api-client';

const root='auth/web/admin/teacher-applications',id='00000000-0000-0000-0000-000000000001',activationRoot='auth/web/admin/teacher-activations/'+id;
test('admin proxy is independently opt-in, with exact methods and UUID paths',()=>{
  assert.equal(allowedPath(root,'GET',true,false),false);
  assert.equal(allowedPath(root,'GET',false,true),false);
  assert.equal(allowedPath(root,'GET',true,true),true);
  assert.equal(allowedPath(root+'/'+id+'/decision','POST',true,true),true);
  assert.equal(allowedPath(activationRoot+'/activate','POST',true,true),true);
  assert.equal(allowedPath(activationRoot+'/revoke','POST',true,true),true);
  for(const path of [root+'/bad',root+'/'+id+'/extra','auth/web/admin/accounts','auth/admin/teacher-applications'])assert.equal(allowedPath(path,'GET',true,true),false);
  assert.equal(allowedPath(root+'/'+id+'/decision','GET',true,true),false);
});
test('only canonical bounded queue queries are forwarded',()=>{
  const query=(s:string,path=root)=>validatedProxyQuery(path,'GET',new URLSearchParams(s));
  assert.equal(query('status=APPROVED&offset=25&limit=25'),'?status=APPROVED&limit=25&offset=25');
  for(const value of ['status=DRAFT','status=SUBMITTED&status=APPROVED','limit=0','limit=101','offset=-1','offset=10001','token=secret'])assert.equal(query(value),null);
  assert.equal(query('offset=25',root+'/'+id),null);
  assert.equal(query('token=secret','auth/web/me'),'');
});
const detail:TeacherReviewDetail={id,status:'SUBMITTED',version:1,headline:'Test',biography:'Test',qualificationsSummary:'Test',yearsExperience:1,subjects:['Math'],languages:['English'],submittedAt:'2026-01-01',decidedAt:null,decisionCode:null,stagingOnly:true};
test('review and activation are separate and bound to current version',()=>{
  assert.deepEqual(availableActions(detail,null),['approve','reject']);
  assert.deepEqual(availableActions({...detail,stagingOnly:false},null),[]);
  const approved={...detail,status:'APPROVED' as const,version:2};
  const activation:TeacherActivation={applicationId:id,applicationVersion:2,profile:null};
  assert.deepEqual(availableActions(approved,null),[]);
  assert.deepEqual(availableActions(approved,activation),['activate']);
  assert.deepEqual(availableActions(approved,{...activation,applicationVersion:1}),[]);
  assert.deepEqual(availableActions({...detail,status:'REJECTED'},activation),[]);
});
test('mutations require valid reason and fresh six-digit input',()=>{
  assert.equal(validAction('approve','QUALIFICATIONS_ACCEPTED','123456'),true);
  assert.equal(validAction('approve','INELIGIBLE','123456'),false);
  assert.equal(validAction('reject','INELIGIBLE','12345'),false);
  assert.equal(validAction('activate','','123456'),true);
  assert.equal(validAction('revoke','POLICY_VIOLATION','123456'),true);
  assert.equal(validAction('revoke','other','123456'),false);
});
