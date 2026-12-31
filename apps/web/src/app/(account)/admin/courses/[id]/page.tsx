import { notFound } from 'next/navigation';
import { AdminCourseDetail } from '@/features/courses/screens/AdminCourseDetail';
import { courseAdminWebEnabled,isCourseId } from '@/features/courses/lib/course-route';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(!courseAdminWebEnabled())notFound();const {id}=await params;if(!isCourseId(id))notFound();return <AdminCourseDetail id={id}/>;
}
