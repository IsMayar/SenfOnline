// Server pages and account entry share exactly the same opt-in rules.
export function courseWebEnabled() {
  return process.env.SENF_WEB_AUTH_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_COURSES_ENABLED==='true';
}
export function courseAdminWebEnabled(){return courseWebEnabled()&&process.env.SENF_WEB_TEACHER_ADMIN_ENABLED==='true';}
export const isCourseId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
