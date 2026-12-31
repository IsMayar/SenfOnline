import type { Copy,CourseCopy } from '@senfonline/i18n';
import { AuthError } from '@/features/auth/api/web-auth-client';
import { errorMessage } from '@/features/auth/lib/auth-error';
export function courseError(error:unknown,c:CourseCopy,t:Copy) {
  if(error instanceof AuthError){
    if(error.code==='MFA_REQUIRED')return c.mfa;
    if(error.code==='STALE_COURSE')return c.stale;
    if(error.code==='COURSE_INCOMPLETE')return c.incomplete;
    if(error.code==='COURSE_TEACHER_NOT_ELIGIBLE')return c.notEligible;
    if(error.status===404)return c.notFound;
    if(error.status===403)return c.denied;
    if(error.status===409)return c.invalidAction;
    if(error.status===400)return c.invalid;
  }
  return errorMessage(error,t);
}
