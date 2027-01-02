import test from 'node:test';
import assert from 'node:assert/strict';
import { classroomViews,classroomPath,isClassroomView,isLobby,isLive,isSummary,isReplay,isTeacher,classFor } from '../../src/features/classroom/lib/classroom-design.ts';
test('all 41 reference states have unique development preview paths',()=>{
 assert.equal(classroomViews.length,41);
 assert.equal(new Set(classroomViews.map(classroomPath)).size,41);
 assert.ok(classroomViews.every(isClassroomView));
 assert.equal(isClassroomView('unknown'),false);
});
test('each reference has exactly one layout',()=>{
 for(const view of classroomViews)assert.equal([isLobby(view),isLive(view),isSummary(view),isReplay(view)].filter(Boolean).length,1,view);
});
test('class role and private lesson layouts are distinguished',()=>{
 assert.equal(classFor('teacher-private-lobby'),'teacher-private-class');
 assert.equal(classFor('student-private-lobby'),'student-private-class');
 assert.equal(isTeacher('request-recording'),true);
 assert.equal(isTeacher('recording-consent'),false);
 assert.equal(isTeacher('student-more-controls'),false);
});
