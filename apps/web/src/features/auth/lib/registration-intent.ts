// Navigation preference only: it never changes roles, age band or eligibility.
let teacherIntent=false;
export function rememberTeacherIntent(value:boolean){teacherIntent=value;}
export function teacherRegistrationIntent(){return teacherIntent;}
export function maskEmail(value:string){
  const at=value.lastIndexOf('@');
  if(at<1)return '';
  return value[0]+'•••••'+value.slice(at);
}
export function needsGuardian(value:string){return value==='under13'||value==='teen';}
