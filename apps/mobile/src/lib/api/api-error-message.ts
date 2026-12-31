import { NativeAuthError } from '@senfonline/api-client';
import type { Copy } from '@senfonline/i18n';
export function errorMessage(e: unknown, t: Copy) {
  const status = e instanceof NativeAuthError ? e.status : 503;
  return status === 429 ? t.rate : status === 409 ? t.conflict : status >= 500 ? t.unavailable : status === 401 || status === 403 ? t.denied : t.invalid;
}
