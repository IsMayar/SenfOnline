import { notFound } from 'next/navigation';
import { TeacherCourseEditorScreen } from '@/features/course-management/screens/TeacherCourseEditorScreen';
import { courseWebEnabled,isCourseId } from '@/server/config/course-route-policy';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(!courseWebEnabled())notFound();const {id}=await params;if(!isCourseId(id))notFound();return <TeacherCourseEditorScreen id={id}/>;
}
