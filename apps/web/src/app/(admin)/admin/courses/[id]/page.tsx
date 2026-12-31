import { notFound } from 'next/navigation';
import { AdminCourseDetailScreen } from '@/features/course-management/screens/AdminCourseDetailScreen';
import { courseAdminWebEnabled,isCourseId } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(!courseAdminWebEnabled())notFound();const {id}=await params;if(!isCourseId(id))notFound();return <AdminCourseDetailScreen id={id}/>;
}
