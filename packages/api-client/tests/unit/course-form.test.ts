import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCourseFields,parseCourseDraft,isCourseComplete,isCourseEditable } from '../../src/course/course-form.ts';
import { courseDecisionReasons } from '../../src/course/types.ts';
const valid={...toCourseFields(),title:' Live algebra ',description:' Class description ',categoryCode:'mathematics',subjectCode:'algebra',languages:'دری\n日本語\nپښتو',learningObjectives:'Solve equations\nCheck answers'};
test('course draft payload preserves unrestricted Unicode, objective order and private capacity',()=>{
  const draft=parseCourseDraft(valid);assert.ok(draft);
  assert.equal(draft.title,'Live algebra');assert.equal(draft.capacity,1);
  assert.deepEqual(draft.languages,['دری','日本語','پښتو']);
  assert.deepEqual(draft.learningObjectives,['Solve equations','Check answers']);
  assert.ok(isCourseComplete(draft));assert.deepEqual(parseCourseDraft(toCourseFields(draft)),draft);
});
test('validation rejects invalid capacity, missing taxonomy and duplicate or oversized labels',()=>{
  assert.equal(parseCourseDraft({...valid,capacity:'2'}),null);
  assert.equal(parseCourseDraft({...valid,classType:'GROUP',capacity:'1'}),null);
  assert.equal(parseCourseDraft({...valid,classType:'GROUP',capacity:'51'}),null);
  assert.equal(parseCourseDraft({...valid,classType:'GROUP',capacity:'2.5'}),null);
  assert.ok(parseCourseDraft({...valid,classType:'GROUP',capacity:'50'}));
  assert.equal(parseCourseDraft({...valid,subjectCode:'../invalid'}),null);
  assert.equal(parseCourseDraft({...valid,languages:'English\nenglish'}),null);
  assert.equal(parseCourseDraft({...valid,languages:'x'.repeat(121)}),null);
  assert.equal(parseCourseDraft({...valid,learningObjectives:'x'.repeat(401)}),null);
  const incomplete=parseCourseDraft({...valid,description:'',learningObjectives:''});
  assert.ok(incomplete);assert.equal(isCourseComplete(incomplete),false);
});
test('editing only draft/correction states and explicit review reason options',()=>{
  assert.equal(isCourseEditable('DRAFT'),true);assert.equal(isCourseEditable('CHANGES_REQUESTED'),true);
  for(const status of ['SUBMITTED','APPROVED','REJECTED','PUBLISHED'] as const)assert.equal(isCourseEditable(status),false);
  assert.deepEqual(courseDecisionReasons.PUBLISHED,['APPROVED_FOR_STAGING']);
  assert.deepEqual(courseDecisionReasons.APPROVED,['CONTENT_ACCEPTED']);
});
