import { notFound } from 'next/navigation';
import { AdminOverviewScreen } from '@/features/admin-workspace/screens/AdminOverviewScreen';
import { courseAdminWebEnabled } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default function Page(){
 if(process.env.SENF_WEB_AUTH_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ADMIN_ENABLED!=='true')notFound();
 return <AdminOverviewScreen coursesEnabled={courseAdminWebEnabled()}/>;
}
