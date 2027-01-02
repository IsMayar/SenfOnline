import { AuthScreen } from '@/features/auth/screens/AuthScreen';
export default async function Page({searchParams}:{searchParams:Promise<{role?:string|string[]}>}){
  const {role}=await searchParams;
  return <AuthScreen mode="sign-up" initialTeacher={role==='teacher'}/>;
}
