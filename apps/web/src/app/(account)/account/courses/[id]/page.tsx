import { notFound } from 'next/navigation';
import { TeacherCourseEditor } from '@/features/courses/screens/TeacherCourseEditor';
import { courseWebEnabled,isCourseId } from '@/features/courses/lib/course-route';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(!courseWebEnabled())notFound();const {id}=await params;if(!isCourseId(id))notFound();return <TeacherCourseEditor id={id}/>;
}
