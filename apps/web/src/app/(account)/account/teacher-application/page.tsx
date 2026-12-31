import { notFound } from 'next/navigation';
import { TeacherApplicationScreen } from '@/features/teacher-onboarding/screens/TeacherApplicationScreen';
export const dynamic='force-dynamic';
export default function Page(){
  if(process.env.SENF_WEB_TEACHER_ENABLED!=='true'||process.env.SENF_WEB_AUTH_ENABLED!=='true')notFound();
  return <TeacherApplicationScreen/>;
}
