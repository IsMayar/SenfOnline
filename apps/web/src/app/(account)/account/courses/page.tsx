import { notFound } from 'next/navigation';
import { TeacherCoursesScreen } from '@/features/courses/screens/TeacherCoursesScreen';
import { courseWebEnabled } from '@/features/courses/lib/course-route';
export const dynamic='force-dynamic';
export default function Page(){if(!courseWebEnabled())notFound();return <TeacherCoursesScreen/>;}
