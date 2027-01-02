import { notFound } from 'next/navigation';
import { courseAdminWebEnabled } from '@/server/config/course-route-policy';
import { AdminTeacherQueueScreen } from '@/features/teacher-administration/screens/AdminTeacherQueueScreen';
export const dynamic='force-dynamic';
export default function Page(){
  if(process.env.SENF_WEB_AUTH_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ADMIN_ENABLED!=='true')notFound();

  return <AdminTeacherQueueScreen coursesEnabled={courseAdminWebEnabled()}/>;
}
