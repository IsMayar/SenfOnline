import { AccountScreen } from '@/features/account/screens/AccountScreen';
import { courseWebEnabled,courseAdminWebEnabled } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default function AccountPage() {
  return <AccountScreen coursesEnabled={courseWebEnabled()} courseAdminEnabled={courseAdminWebEnabled()} teacherAdminEnabled={process.env.SENF_WEB_AUTH_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ADMIN_ENABLED==='true'} teacherEnabled={process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_AUTH_ENABLED==='true'}/>;
}
