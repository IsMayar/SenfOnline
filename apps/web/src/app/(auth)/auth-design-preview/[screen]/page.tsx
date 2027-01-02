// Reference fixtures are not production routes and cannot mutate account/application data.
import { notFound } from 'next/navigation';
import { AuthScreen, type Mode } from '@/features/auth/screens/AuthScreen';
import { TeacherApplicationScreen } from '@/features/teacher-onboarding/screens/TeacherApplicationScreen';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{screen:string}>}){
  if(process.env.NODE_ENV!=='development')notFound();
  const {screen}=await params;
  const modes:Record<string,Mode>={'sign-in':'sign-in','student-registration':'sign-up','teacher-registration':'sign-up','verify-email':'verify-email','forgot-password':'forgot-password','recovery-code':'verify-recovery-token','reset-password':'reset-password','guardian':'guardian'};
  if(Object.hasOwn(modes,screen))return <AuthScreen mode={modes[screen]} initialTeacher={screen==='teacher-registration'} preview/>;
  switch(screen){
    case 'profile':case 'background':case 'review':case 'pending':case 'changes':case 'approved':case 'rejected':return <TeacherApplicationScreen preview={screen}/>;
    default:notFound();
  }
}
