import { allowedPath, validatedProxyQuery, bodyLimit, authCookies, exactHttpsOrigin, safeResponseCookie } from '../../../../server/api/api-proxy-policy.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const noStore = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
function fail(status: number, code: string) {
  return Response.json({ status, code }, { status, headers: noStore });
}

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  if (!allowedPath(path, request.method, process.env.SENF_WEB_TEACHER_ENABLED === 'true', process.env.SENF_WEB_TEACHER_ADMIN_ENABLED === 'true', process.env.SENF_WEB_COURSES_ENABLED === 'true', process.env.SENF_WEB_DISCOVERY_ENABLED === 'true')) return fail(404, 'NOT_FOUND');
  if (process.env.SENF_WEB_AUTH_ENABLED !== 'true') return fail(503, 'AUTH_UNAVAILABLE');
  const query = validatedProxyQuery(path, request.method, new URL(request.url).searchParams);
  if (query === null) return fail(400, 'INVALID_REQUEST');
  const origin = exactHttpsOrigin(process.env.SENF_WEB_ORIGIN);
  const upstream = process.env.SENF_API_ORIGIN;
  if (!origin || !upstream) return fail(503, 'AUTH_UNAVAILABLE');
  let base: URL;
  try {
    base = new URL(upstream);
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.pathname !== '/' || base.search || base.hash)
      return fail(503, 'AUTH_UNAVAILABLE');
  } catch { return fail(503, 'AUTH_UNAVAILABLE'); }
  // Browser writes must originate from the explicit HTTPS origin; never synthesize trust
  // from Host, forwarding headers, or the configured origin.
  if (request.method !== 'GET' && request.headers.get('origin') !== origin) return fail(403, 'FORBIDDEN');
  const headers = new Headers({ Accept: 'application/json' });
  const cookie = authCookies(request.headers.get('cookie'));
  if (cookie) headers.set('Cookie', cookie);
  const csrf = request.headers.get('x-xsrf-token');
  if (csrf) headers.set('X-XSRF-TOKEN', csrf);
  if (request.method !== 'GET') headers.set('Origin', origin);
  let body: string | undefined;
  if (request.method === 'POST' || request.method === 'PUT') {
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return fail(415, 'INVALID_REQUEST');
    // Authentication requests are very small. Stream-bound the body before forwarding.
    const reader = request.body?.getReader();
    if (!reader) return fail(400, 'INVALID_REQUEST');
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > bodyLimit(path, request.method)) { await reader.cancel(); return fail(413, 'INVALID_REQUEST'); }
        chunks.push(value);
      }
      body = Buffer.concat(chunks).toString('utf8');
      JSON.parse(body);
    } catch { return fail(400, 'INVALID_REQUEST'); }
    headers.set('Content-Type', 'application/json');
  }
  try {
    const response = await fetch(new URL('/api/v1/' + path + query, base), {
      method: request.method, headers, body, redirect: 'manual', cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    });
    if (response.status >= 300 && response.status < 400) return fail(502, 'AUTH_UNAVAILABLE');
    const out = new Headers(noStore);
    const type = response.headers.get('content-type');
    if (type?.includes('json')) out.set('Content-Type', type);
    const retry = response.headers.get('retry-after');
    if (retry && /^\d+$/.test(retry)) out.set('Retry-After', retry);
    for (const item of response.headers.getSetCookie()) {
      if (safeResponseCookie(item)) out.append('Set-Cookie', item);
    }
    if (response.status === 204) return new Response(null, { status: 204, headers: out });
    if (!type?.includes('json')) {
      if (response.ok) return fail(502, 'AUTH_UNAVAILABLE');
      return Response.json({ status: response.status, code: 'REQUEST_FAILED' }, { status: response.status, headers: out });
    }
    return new Response(await response.text(), { status: response.status, headers: out });
  } catch { return fail(503, 'AUTH_UNAVAILABLE'); }
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
