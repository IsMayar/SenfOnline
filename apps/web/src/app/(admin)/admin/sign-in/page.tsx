import { notFound } from 'next/navigation';
import { AdminSignInScreen } from '@/features/auth/screens/AdminSignInScreen';
export const dynamic='force-dynamic';
export default function Page(){
  if(process.env.SENF_WEB_AUTH_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_TEACHER_ADMIN_ENABLED!=='true')notFound();

  return <AdminSignInScreen/>;
}
