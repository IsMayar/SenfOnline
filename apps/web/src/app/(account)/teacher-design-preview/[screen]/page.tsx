import { notFound } from 'next/navigation';
import { isTeacherView } from '@/features/teacher-workspace/lib/teacher-design';
import { TeacherDesignPreview } from '@/features/teacher-workspace/screens/TeacherDesignPreviewScreen';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{screen:string}>}){
 if(process.env.NODE_ENV!=='development')notFound();
 const {screen}=await params;
 if(!isTeacherView(screen))notFound();
 return <TeacherDesignPreview key={screen} view={screen}/>;
}
