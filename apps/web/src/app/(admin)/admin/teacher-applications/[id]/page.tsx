import { notFound } from 'next/navigation';
import { courseAdminWebEnabled } from '@/server/config/course-route-policy';
import { AdminTeacherDetailScreen } from '@/features/teacher-administration/screens/AdminTeacherDetailScreen';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(process.env.SENF_WEB_AUTH_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ADMIN_ENABLED!=='true')notFound();
  const {id}=await params;if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
  return <AdminTeacherDetailScreen id={id} coursesEnabled={courseAdminWebEnabled()}/>;
}
