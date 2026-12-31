import type { Locale } from '@senfonline/i18n';

import type { Account, Profile, Session } from '@senfonline/api-client';
export type { Account, Profile, Session } from '@senfonline/api-client';
export class AuthError extends Error {
  constructor(public readonly status: number, public readonly code?: string) { super('Authentication request failed'); }
}
export async function api<T>(path: string, method = 'GET', body?: unknown, csrf = false): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrf) {
    const token = await api<{ token: string; headerName: string }>('auth/web/csrf');
    if (token.headerName.toLowerCase() !== 'x-xsrf-token' || !token.token) throw new AuthError(503);
    headers[token.headerName] = token.token;
  }
  let response: Response;
  try {
    response = await fetch('/api/senf/' + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin', cache: 'no-store',
    });
  } catch { throw new AuthError(503); }
  if (!response.ok) {
    let code: string | undefined;
    try {
      const problem = await response.json() as { code?: unknown };
      if (typeof problem?.code === 'string' && /^[A-Z_]{1,64}$/.test(problem.code)) code = problem.code;
    } catch { /* generic error; never expose upstream messages */ }
    throw new AuthError(response.status, code);
  }
  return response.status === 204 ? undefined as T : await response.json() as T;
}

let currentEmail = '';
export function rememberEmail(email: string) { currentEmail = email; }
export function rememberedEmail() { return currentEmail; }

async function serialized<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request('senfonline-auth', task);
  return task();
}

const me = () => api<Account>('auth/web/me');
let refreshFlight: Promise<Account> | null = null;
async function getAccount(): Promise<Account> {
  try { return await me(); }
  catch (error) {
    if (!(error instanceof AuthError) || error.status !== 401) throw error;
    // No automatic refresh where cross-tab coordination is unavailable.
    if (typeof navigator === 'undefined' || !navigator.locks) throw error;
    if (!refreshFlight) {
      refreshFlight = serialized(async () => {
        try { return await me(); }
        catch (again) {
          if (!(again instanceof AuthError) || again.status !== 401) throw again;
        }
        await api('auth/web/refresh', 'POST', {}, true);
        return me();
      }).finally(() => { refreshFlight = null; });
    }
    return refreshFlight;
  }
}

export const auth = {
  register: (input: { displayName: string; email: string; password: string; locale: Locale; timeZone: string }) =>
    api('auth/register', 'POST', input),
  verify: (token: string) => api('auth/verify-email', 'POST', { token }),
  resend: (email: string) => api('auth/resend-verification', 'POST', { email }),
  forgot: (email: string) => api('auth/password/forgot', 'POST', { email }),
  verifyResetToken: (token: string) => api<void>('auth/password/verify-reset-token', 'POST', { token }),
  reset: (token: string, newPassword: string) => api('auth/password/reset', 'POST', { token, newPassword }),
  login: (email: string, password: string, mfaCode?: string) => serialized(() => api('auth/web/login', 'POST', { email, password, ...(mfaCode ? {mfaCode} : {}) }, true)),
  logout: () => serialized(() => api('auth/web/logout', 'POST', {}, true)),
  getAccount,
  profile: () => api<Profile>('auth/web/me/profile'),
  updateProfile: (profile: Omit<Profile, 'id'>) => api<Profile>('auth/web/me/profile', 'PUT', profile, true),
  sessions: () => api<{items: Session[]}>('auth/web/me/sessions'),
  revoke: (id: string) => api('auth/web/me/sessions/' + encodeURIComponent(id), 'DELETE', undefined, true),
  changePassword: (currentPassword: string, newPassword: string) =>
    serialized(() => api('auth/web/me/password', 'POST', { currentPassword, newPassword }, true)),
};
