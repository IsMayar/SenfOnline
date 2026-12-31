import { notFound } from 'next/navigation';
import { TeacherCoursesScreen } from '@/features/course-management/screens/TeacherCoursesScreen';
import { courseWebEnabled } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default function Page(){if(!courseWebEnabled())notFound();return <TeacherCoursesScreen/>;}
