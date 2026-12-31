import type { TeacherReviewDetail, TeacherActivation } from '@senfonline/api-client';
export type AdminAction='approve'|'reject'|'activate'|'revoke';
export const reviewReasons=['QUALIFICATIONS_INSUFFICIENT','INELIGIBLE','INFORMATION_INCOMPLETE'] as const;
export const revokeReasons=['ELIGIBILITY_LOST','POLICY_VIOLATION','USER_REQUEST','REVIEW_REQUIRED'] as const;
export function availableActions(detail:TeacherReviewDetail,activation:TeacherActivation|null):AdminAction[]{
  if(!detail.stagingOnly)return [];
  if(detail.status==='SUBMITTED')return ['approve','reject'];
  if(detail.status!=='APPROVED'||!activation||activation.applicationId!==detail.id||activation.applicationVersion!==detail.version)return [];
  if(!activation.profile)return ['activate'];
  return activation.profile.stagingOnly&&!activation.profile.publicVisible&&activation.profile.status==='ACTIVE'?['revoke']:[];
}
export function validAction(action:AdminAction,reason:string,code:string){
  if(!/^\d{6}$/.test(code))return false;
  if(action==='approve')return reason==='QUALIFICATIONS_ACCEPTED';
  if(action==='reject')return reviewReasons.some(x=>x===reason);
  if(action==='activate')return reason==='';
  return revokeReasons.some(x=>x===reason);
}
