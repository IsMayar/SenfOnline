import { isTeacherView } from '@/features/teacher-workspace/lib/teacher-design';
import { AccountScreen } from '@/features/account/screens/AccountScreen';
import { courseWebEnabled,courseAdminWebEnabled } from '@/server/config/course-route-policy';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default async function AccountPage({searchParams}:{searchParams:Promise<{teacherView?:string|string[]}>}) {
  const {teacherView}=await searchParams;
  const initialTeacherView=typeof teacherView==='string'&&isTeacherView(teacherView)?teacherView:'dashboard';
  return <AccountScreen initialTeacherView={initialTeacherView} discoveryEnabled={discoveryWebEnabled()} coursesEnabled={courseWebEnabled()} courseAdminEnabled={courseAdminWebEnabled()} teacherAdminEnabled={process.env.SENF_WEB_AUTH_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ADMIN_ENABLED==='true'} teacherEnabled={process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_AUTH_ENABLED==='true'}/>;
}
