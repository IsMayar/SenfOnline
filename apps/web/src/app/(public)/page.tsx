import HomeScreen from '@/features/home/screens/HomeScreen';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default function Page(){
  return <HomeScreen discoveryEnabled={discoveryWebEnabled()} teacherEnabled={process.env.SENF_WEB_TEACHER_ENABLED==='true'&&process.env.SENF_WEB_AUTH_ENABLED==='true'}/>;
}
