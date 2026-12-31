import HomeScreen from '@/features/home/screens/HomeScreen';
export const dynamic='force-dynamic';
export default function Page(){
  return <HomeScreen teacherEnabled={process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_AUTH_ENABLED==='true'}/>;
}
