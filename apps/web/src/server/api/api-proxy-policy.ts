import { discoveryQuery } from '@senfonline/api-client';
// Only these browser-safe identity and private teacher endpoints can be forwarded.
// Never proxy native credentials, arbitrary URLs or unrelated admin/guardian workflows.
const endpoints: Record<string, readonly string[]> = {
  'auth/web/csrf': ['GET'],
  'auth/web/me': ['GET'],
  'auth/web/login': ['POST'],
  'auth/web/refresh': ['POST'],
  'auth/web/logout': ['POST'],
  'auth/register': ['POST'],
  'auth/verify-email': ['POST'],
  'auth/resend-verification': ['POST'],
  'auth/password/forgot': ['POST'],
  'auth/password/verify-reset-token': ['POST'],
  'auth/password/reset': ['POST'],
  'auth/web/me/profile': ['GET', 'PUT'],
  'auth/web/me/password': ['POST'],
  'auth/web/me/sessions': ['GET'],
};
const teacherEndpoints: Record<string, readonly string[]> = {
  'auth/web/me/teacher-application': ['GET','POST','PUT'],
  'auth/web/me/teacher-application/submit': ['POST'],
  'auth/web/me/teacher-application/withdraw': ['POST'],
  'auth/web/me/teacher-profile': ['GET'],
};
const queuePath = 'auth/web/admin/teacher-applications';
const uuid = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';
const reviewDetail = new RegExp('^'+queuePath+'/'+uuid+'$');
const reviewDecision = new RegExp('^'+queuePath+'/'+uuid+'/decision$');
const activationDetail = new RegExp('^auth/web/admin/teacher-activations/'+uuid+'$');
const activationMutation = new RegExp('^auth/web/admin/teacher-activations/'+uuid+'/(activate|revoke)$');
const coursesPath='auth/web/me/courses';
const courseAdminPath='auth/web/admin/courses';
const catalogPath='auth/web/me/catalog/categories';
const courseDetail=new RegExp('^'+coursesPath+'/'+uuid+'$');
const courseMutation=new RegExp('^'+coursesPath+'/'+uuid+'/(submit|discard)$');
const courseAdminDetail=new RegExp('^'+courseAdminPath+'/'+uuid+'$');
const courseAdminDecision=new RegExp('^'+courseAdminPath+'/'+uuid+'/decision$');
const catalogSubjects=new RegExp('^'+catalogPath+'/[a-z0-9]+(-[a-z0-9]+)*/subjects$');
const discoveryPath='auth/web/me/discovery/';
const discoveryDetail=new RegExp('^'+discoveryPath+'(courses|teachers)/'+uuid+'$');
export function allowedPath(path: string, method: string, teacherEnabled = false, adminEnabled = false, coursesEnabled = false, discoveryEnabled = false): boolean {
  if(discoveryEnabled&&method==='GET'&&(path===discoveryPath+'courses'||path===discoveryPath+'teachers'||discoveryDetail.test(path)||path===catalogPath||catalogSubjects.test(path)))return true;
  if (teacherEnabled && coursesEnabled) {
    if (method==='GET' && (path===coursesPath||courseDetail.test(path)||path===catalogPath||catalogSubjects.test(path))) return true;
    if (method==='POST' && (path===coursesPath||courseMutation.test(path))) return true;
    if (method==='PUT' && courseDetail.test(path)) return true;
    if (adminEnabled && method==='GET' && (path===courseAdminPath||courseAdminDetail.test(path))) return true;
    if (adminEnabled && method==='POST' && courseAdminDecision.test(path)) return true;
  }
  if (teacherEnabled && adminEnabled) {
    if (method==='GET' && (path===queuePath||reviewDetail.test(path)||activationDetail.test(path))) return true;
    if (method==='POST' && (reviewDecision.test(path)||activationMutation.test(path))) return true;
  }
  if (teacherEnabled && Object.hasOwn(teacherEndpoints, path)) return teacherEndpoints[path]!.includes(method);
  return Object.hasOwn(endpoints, path) && endpoints[path]!.includes(method)
    || method === 'DELETE' && /^auth\/web\/me\/sessions\/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(path);
}
export const cookieNames = new Set(['__Host-senf-access', '__Host-senf-refresh', '__Host-senf-csrf']);
export function authCookies(cookie: string | null): string {
  return (cookie ?? '').split(';').map(x => x.trim()).filter(x => cookieNames.has(x.split('=', 1)[0] ?? '')).join('; ');
}
export function safeResponseCookie(cookie: string): boolean {
  const name = cookie.split('=', 1)[0] ?? '';
  const attributes = cookie.split(';').slice(1).map(x => x.trim().toLowerCase());
  return cookieNames.has(name) && attributes.includes('secure') && attributes.includes('httponly')
    && attributes.includes('path=/') && attributes.includes('samesite=strict')
    && !attributes.some(x => x.startsWith('domain='));
}
export function exactHttpsOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value ? value : null;
  } catch { return null; }
}

// Application text may use multibyte scripts and JSON escapes; keep all other auth requests at 8 KiB.
export function bodyLimit(path: string, method: string): number {
  if(path==='auth/web/me/teacher-application'&&method==='PUT')return 65536;
  return (path===coursesPath && method==='POST') || (courseDetail.test(path) && method==='PUT') ? 131072 : 8192;
}

// Only named pagination/filter parameters are forwarded, canonicalized and bounded.
export function validatedProxyQuery(path: string, method: string, params: URLSearchParams): string | null {
  if(path===discoveryPath+'courses'||path===discoveryPath+'teachers'||discoveryDetail.test(path)){
    if(method!=='GET')return null;
    return discoveryQuery(discoveryDetail.test(path)?'detail':path===discoveryPath+'courses'?'courses':'teachers',params);
  }
  if(path.startsWith(discoveryPath))return null;
  const isCatalog=path===catalogPath||catalogSubjects.test(path);
  const isOwnerQueue=path===coursesPath;
  const isReviewQueue=path===queuePath||path===courseAdminPath;
  const isCourseRoute=path.startsWith(coursesPath+'/')||path.startsWith(courseAdminPath+'/')||isCatalog;
  if(!isCatalog&&!isOwnerQueue&&!isReviewQueue) {
    return path.startsWith('auth/web/admin/')||isCourseRoute ? (params.size===0?'':null) : '';
  }
  if(method!=='GET')return params.size===0?'':null;
  const allowed=new Set(['limit','offset',...(isCatalog?['locale']:isReviewQueue?['status']:[])]);
  for(const key of params.keys())if(!allowed.has(key)||params.getAll(key).length!==1)return null;
  const limit=params.get('limit')??'25',offset=params.get('offset')??'0';
  if(!/^\d{1,3}$/.test(limit)||Number(limit)<1||Number(limit)>100||!/^\d{1,5}$/.test(offset)||Number(offset)>10000)return null;
  const result=new URLSearchParams();
  if(isReviewQueue){
    const status=params.get('status')??'SUBMITTED';
    const statuses=path===courseAdminPath?['SUBMITTED','APPROVED','REJECTED','CHANGES_REQUESTED','PUBLISHED']:['SUBMITTED','APPROVED','REJECTED'];
    if(!statuses.includes(status))return null;
    result.set('status',status);
  }
  if(isCatalog){
    const locale=params.get('locale')??'en';
    if(!['en','fa-AF','ps-AF','ar'].includes(locale))return null;
    result.set('locale',locale);
  }
  result.set('limit',String(Number(limit)));result.set('offset',String(Number(offset)));
  return '?'+result.toString();
}
