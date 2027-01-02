import test from 'node:test';
import assert from 'node:assert/strict';
import {teacherScreens,isTeacherView,teacherActive,teacherMobileActive,teacherNav,teacherPreviewPath} from '../../src/features/teacher-workspace/lib/teacher-design.ts';
test('all 33 teacher design routes are uniquely addressed',()=>{
 assert.equal(teacherScreens.length,33);
 assert.equal(new Set(teacherScreens.map(teacherPreviewPath)).size,33);
 assert.ok(teacherScreens.every(isTeacherView));
 assert.equal(isTeacherView('not-a-screen'),false);
});
test('detail and wizard screens select their proper parent navigation',()=>{
 assert.equal(teacherActive('course-pricing'),'courses');
 assert.equal(teacherActive('recording-blocked'),'recordings');
 assert.equal(teacherActive('reschedule-request'),'private-lessons');
 assert.equal(teacherActive('student-detail'),'students');
 assert.equal(teacherActive('transaction-detail'),'earnings');
 assert.ok(teacherNav.every(([v])=>isTeacherView(v)));
});
test('mobile teach menu covers all teaching detail states',()=>{
 assert.equal(teacherMobileActive('course-setup'),'courses');
 assert.equal(teacherMobileActive('attendance'),'courses');
 assert.equal(teacherMobileActive('recording-share'),'courses');
 assert.equal(teacherMobileActive('availability'),'calendar');
 assert.equal(teacherMobileActive('conversation'),'messages');
 assert.equal(teacherMobileActive('security'),'workspace-menu');
});
