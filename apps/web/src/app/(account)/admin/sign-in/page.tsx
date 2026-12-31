import { notFound } from 'next/navigation';
import { AdminStaffSignIn } from '@/features/teacher-admin/screens/AdminStaffSignIn';
export const dynamic='force-dynamic';
export default function Page(){
  if(process.env.SENF_WEB_AUTH_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ADMIN_ENABLED!=='true')notFound();

  return <AdminStaffSignIn/>;
}
