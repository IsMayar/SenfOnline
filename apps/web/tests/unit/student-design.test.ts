import test from 'node:test';
import assert from 'node:assert/strict';
import { activeView, initials, isStudentView, studentScreens, studentNav } from '../../src/features/student-workspace/lib/student-design.ts';
test('student reference inventory has 21 unique development routes',()=>{
 assert.equal(studentScreens.length,21);
 assert.equal(new Set(studentScreens).size,21);
 assert.ok(studentScreens.every(isStudentView));
 assert.equal(isStudentView('unknown'),false);
});
test('detail and settings views keep their parent selected',()=>{
 assert.equal(activeView('course-detail'),'my-courses');
 assert.equal(activeView('reschedule'),'private-lessons');
 assert.equal(activeView('conversation'),'messages');
 assert.equal(activeView('preferences'),'profile');
 assert.equal(activeView('recording-player'),'recordings');
 assert.ok(studentNav.every(([route])=>isStudentView(route)));
});
test('account avatar initials are derived from display name',()=>{
 assert.equal(initials('Faisal Mayar'),'FM');
 assert.equal(initials('  '),'S');
});
