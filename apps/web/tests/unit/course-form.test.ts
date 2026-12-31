import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseFields,parseCourse,isComplete,isEditable } from '../../src/features/courses/lib/course-form.ts';
import { courseDecisionReasons } from '../../../../packages/api-client/src/course-types.ts';
const valid={...courseFields(),title:' Live algebra ',description:' Class description ',categoryCode:'mathematics',subjectCode:'algebra',languages:'دری\n日本語\nپښتو',learningObjectives:'Solve equations\nCheck answers'};
test('course draft payload preserves unrestricted Unicode, objective order and private capacity',()=>{
  const draft=parseCourse(valid);assert.ok(draft);
  assert.equal(draft.title,'Live algebra');assert.equal(draft.capacity,1);
  assert.deepEqual(draft.languages,['دری','日本語','پښتو']);
  assert.deepEqual(draft.learningObjectives,['Solve equations','Check answers']);
  assert.ok(isComplete(draft));assert.deepEqual(parseCourse(courseFields(draft)),draft);
});
test('validation rejects invalid capacity, missing taxonomy and duplicate or oversized labels',()=>{
  assert.equal(parseCourse({...valid,capacity:'2'}),null);
  assert.equal(parseCourse({...valid,classType:'GROUP',capacity:'1'}),null);
  assert.equal(parseCourse({...valid,classType:'GROUP',capacity:'51'}),null);
  assert.equal(parseCourse({...valid,classType:'GROUP',capacity:'2.5'}),null);
  assert.ok(parseCourse({...valid,classType:'GROUP',capacity:'50'}));
  assert.equal(parseCourse({...valid,subjectCode:'../invalid'}),null);
  assert.equal(parseCourse({...valid,languages:'English\nenglish'}),null);
  assert.equal(parseCourse({...valid,languages:'x'.repeat(121)}),null);
  assert.equal(parseCourse({...valid,learningObjectives:'x'.repeat(401)}),null);
  const incomplete=parseCourse({...valid,description:'',learningObjectives:''});
  assert.ok(incomplete);assert.equal(isComplete(incomplete),false);
});
test('editing only draft/correction states and explicit review reason options',()=>{
  assert.equal(isEditable('DRAFT'),true);assert.equal(isEditable('CHANGES_REQUESTED'),true);
  for(const status of ['SUBMITTED','APPROVED','REJECTED','PUBLISHED'] as const)assert.equal(isEditable(status),false);
  assert.deepEqual(courseDecisionReasons.PUBLISHED,['APPROVED_FOR_STAGING']);
  assert.deepEqual(courseDecisionReasons.APPROVED,['CONTENT_ACCEPTED']);
});
