import { notFound } from 'next/navigation';
import { TeacherCourseEditor } from '@/features/courses/screens/TeacherCourseEditor';
import { courseWebEnabled } from '@/features/courses/lib/course-route';
export const dynamic='force-dynamic';
export default function Page(){if(!courseWebEnabled())notFound();return <TeacherCourseEditor/>;}
