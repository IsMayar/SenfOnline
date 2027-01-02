import { AuthScreen } from '@/features/auth/screens/AuthScreen';
export const dynamic='force-dynamic';
export default function Page(){return <AuthScreen mode="sign-in" teacherEnabled={process.env.SENF_WEB_AUTH_ENABLED==='true'&&process.env.SENF_WEB_TEACHER_ENABLED==='true'}/>;}
