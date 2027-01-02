import test from 'node:test';
import assert from 'node:assert/strict';
import {adminScreens,adminTitles,isAdminView,adminActive,adminMobileActive,adminPreviewPath,adminLivePath} from '../../src/features/admin-workspace/lib/admin-design.ts';
import {adminTables,adminDetails} from '../../src/features/admin-workspace/lib/admin-preview-data.ts';
test('all 40 approved admin routes are unique and have headings',()=>{
 assert.equal(adminScreens.length,40);assert.equal(new Set(adminScreens.map(adminPreviewPath)).size,40);
 assert.ok(adminScreens.every(v=>isAdminView(v)&&adminTitles[v]));assert.equal(isAdminView('unknown'),false);
});
test('review, safety and menu destinations select the correct nav',()=>{
 assert.equal(adminActive('approve-teacher'),'teacher-applications');assert.equal(adminMobileActive('request-changes'),'teacher-applications');assert.equal(adminMobileActive('safety-case'),'safety-reports');assert.equal(adminMobileActive('role-permissions'),'admin-menu');
});
test('only implemented production destinations are exposed by the live shell',()=>{
 assert.equal(adminLivePath('dashboard'),'/admin');assert.equal(adminLivePath('teacher-applications'),'/admin/teacher-applications');assert.equal(adminLivePath('live-courses'),'/admin/courses');
 for(const v of ['payouts','staff-access','transactions','recordings','safety-case'] as const)assert.equal(adminLivePath(v),null);
});
test('preview rows and detail records resolve to known design routes',()=>{
 for(const v of Object.values(adminTables)){assert.ok(isAdminView(v.detail));assert.ok(v.rows.every(r=>r.length===v.columns.length));if(v.create)assert.ok(isAdminView(v.create[1]));}
 for(const v of Object.values(adminDetails)){assert.ok(isAdminView(v.back));for(const [,to] of v.actions)if(to)assert.ok(isAdminView(to));}
});
