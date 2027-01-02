import test from 'node:test';
import assert from 'node:assert/strict';
import { maskEmail, needsGuardian, rememberTeacherIntent, teacherRegistrationIntent } from '../../src/features/auth/lib/registration-intent.ts';

test('student age selection diverts minors to the guardian path',()=>{
  assert.equal(needsGuardian('under13'),true);
  assert.equal(needsGuardian('teen'),true);
  assert.equal(needsGuardian('adult'),false);
  assert.equal(needsGuardian(''),false);
});
test('email reminder reveals only the first local-part character and domain',()=>{
  assert.equal(maskEmail('student@example.com'),'s•••••@example.com');
  assert.equal(maskEmail(''),'');
  assert.equal(maskEmail('invalid'),'');
});
test('teacher registration intent is a resettable navigation preference',()=>{
  rememberTeacherIntent(true);
  assert.equal(teacherRegistrationIntent(),true);
  rememberTeacherIntent(false);
  assert.equal(teacherRegistrationIntent(),false);
});
