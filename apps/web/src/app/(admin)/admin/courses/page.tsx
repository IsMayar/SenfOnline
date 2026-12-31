import { notFound } from 'next/navigation';
import { AdminCourseQueueScreen } from '@/features/course-management/screens/AdminCourseQueueScreen';
import { courseAdminWebEnabled } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default function Page(){if(!courseAdminWebEnabled())notFound();return <AdminCourseQueueScreen/>;}
