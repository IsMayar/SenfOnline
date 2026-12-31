import { notFound } from 'next/navigation';
import { TeacherCourseEditorScreen } from '@/features/course-management/screens/TeacherCourseEditorScreen';
import { courseWebEnabled } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default function Page(){if(!courseWebEnabled())notFound();return <TeacherCourseEditorScreen/>;}
