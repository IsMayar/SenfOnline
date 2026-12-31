import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { allowedPath, bodyLimit, authCookies, exactHttpsOrigin, safeResponseCookie } from '../../src/server/auth/auth-proxy-policy.ts';

test('web allowlist rejects native credentials, admin routes, traversal and unknown methods',()=>{
  assert.equal(allowedPath('auth/web/login','POST'),true);
  assert.equal(allowedPath('auth/password/verify-reset-token','POST'),true);
  assert.equal(allowedPath('auth/password/verify-reset-token','GET'),false);
  assert.equal(allowedPath('auth/web/me','GET'),true);
  assert.equal(allowedPath('auth/login','POST'),false);
  assert.equal(allowedPath('auth/web/admin/accounts/x/suspend','POST'),false);
  assert.equal(allowedPath('auth/web/../login','POST'),false);
  assert.equal(allowedPath('auth/web/login','GET'),false);
  assert.equal(allowedPath('auth/web/me/sessions/00000000-0000-0000-0000-000000000000','DELETE'),true);
  assert.equal(allowedPath('auth/web/me/sessions/abc','DELETE'),false);
});
test('origin and cookies remain narrowly scoped',()=>{
  assert.equal(exactHttpsOrigin('https://staging.example.invalid'),'https://staging.example.invalid');
  assert.equal(exactHttpsOrigin('http://staging.example.invalid'),null);
  assert.equal(exactHttpsOrigin('https://staging.example.invalid/'),null);
  assert.equal(authCookies('tracking=abc; __Host-senf-access=synthetic; other=abc'),'__Host-senf-access=synthetic');
  const cookie='__Host-senf-access=synthetic; Path=/; Secure; HttpOnly; SameSite=Strict';
  assert.equal(safeResponseCookie(cookie),true);
  assert.equal(safeResponseCookie(cookie+'; Domain=example.invalid'),false);
  assert.equal(safeResponseCookie(cookie.replace('HttpOnly; ','')),false);
  assert.equal(safeResponseCookie('tracking=abc; Path=/; Secure; HttpOnly; SameSite=Strict'),false);
});

test('teacher proxy is opt-in and scoped to applicant routes',()=>{
  const route='auth/web/me/teacher-application';
  assert.equal(allowedPath(route,'GET'),false);
  assert.equal(allowedPath(route,'PUT',true),true);
  assert.equal(allowedPath(route,'POST',true),true);
  assert.equal(allowedPath(route+'/submit','POST',true),true);
  assert.equal(allowedPath(route+'/withdraw','POST',true),true);
  assert.equal(allowedPath(route+'/submit','GET',true),false);
  assert.equal(allowedPath(route+'/other','GET',true),false);
  assert.equal(allowedPath('auth/web/me/teacher-profile','GET',true),true);
  assert.equal(allowedPath('auth/web/me/teacher-profile','PUT',true),false);
  assert.equal(allowedPath('me/teacher-application','GET',true),false);
  assert.equal(allowedPath('auth/web/admin/teacher-applications','GET',true),false);
  assert.equal(allowedPath('auth/web/admin/teacher-activations/x/activate','POST',true),false);
  assert.equal(bodyLimit(route,'PUT'),65536);
  assert.equal(bodyLimit('auth/web/login','POST'),8192);
});
