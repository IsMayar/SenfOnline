import { AuthError } from '../api/web-auth-client';
import type { Copy } from '@senfonline/i18n';
export function errorMessage(error:unknown,t:Copy) {
  if (!(error instanceof AuthError)) return t.unavailable;
  if (error.status===429) return t.rate;
  if (error.status===409) return t.conflict;
  if (error.status===400) return t.invalid;
  if ([401,403].includes(error.status)) return t.denied;
  return t.unavailable;
}
