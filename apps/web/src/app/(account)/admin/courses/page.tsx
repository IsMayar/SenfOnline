import { notFound } from 'next/navigation';
import { AdminCourseQueue } from '@/features/courses/screens/AdminCourseQueue';
import { courseAdminWebEnabled } from '@/features/courses/lib/course-route';
export const dynamic='force-dynamic';
export default function Page(){if(!courseAdminWebEnabled())notFound();return <AdminCourseQueue/>;}
