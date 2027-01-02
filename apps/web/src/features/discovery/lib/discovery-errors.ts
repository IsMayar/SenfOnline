import type { Copy,DiscoveryCopy } from '@senfonline/i18n';
import { WebApiError } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';

export function discoveryError(error:unknown,c:DiscoveryCopy,t:Copy){
  if(error instanceof WebApiError){
    if(error.status===403)return c.denied;
    if(error.status===404)return c.notFound;
    if(error.status===400)return c.invalid;
  }
  return errorMessage(error,t);
}
