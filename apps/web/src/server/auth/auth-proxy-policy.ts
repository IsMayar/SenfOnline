// Only these browser-safe identity and private teacher endpoints can be forwarded.
// Never proxy native token endpoints, arbitrary URLs, or admin/guardian workflows.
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
export function allowedPath(path: string, method: string, teacherEnabled = false): boolean {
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
  return path === 'auth/web/me/teacher-application' && method === 'PUT' ? 65536 : 8192;
}
