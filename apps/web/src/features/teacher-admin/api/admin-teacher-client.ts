import type { TeacherReviewStatus, TeacherReviewQueue, TeacherReviewDetail, TeacherActivation } from '@senfonline/api-client';
import { api } from '@/features/auth/api/web-auth-client';
const review='auth/web/admin/teacher-applications', activation='auth/web/admin/teacher-activations';
export const adminTeacher={
  queue:(status:TeacherReviewStatus,offset:number)=>api<TeacherReviewQueue>(review+'?'+new URLSearchParams({status,limit:'25',offset:String(offset)})),
  detail:(id:string)=>api<TeacherReviewDetail>(review+'/'+encodeURIComponent(id)),
  decide:(id:string,version:number,decision:'APPROVED'|'REJECTED',reason:string,mfaCode:string)=>
    api<TeacherReviewDetail>(review+'/'+encodeURIComponent(id)+'/decision','POST',{version,decision,reason,mfaCode},true),
  activation:(id:string)=>api<TeacherActivation>(activation+'/'+encodeURIComponent(id)),
  activate:(id:string,version:number,mfaCode:string)=>
    api<TeacherActivation>(activation+'/'+encodeURIComponent(id)+'/activate','POST',{version,mfaCode},true),
  revoke:(id:string,version:number,reason:string,mfaCode:string)=>
    api<TeacherActivation>(activation+'/'+encodeURIComponent(id)+'/revoke','POST',{version,reason,mfaCode},true),
};
