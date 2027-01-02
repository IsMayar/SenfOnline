import { notFound } from 'next/navigation';
import { isStudentView } from '@/features/student-workspace/lib/student-design';
import { StudentDesignPreview } from '@/features/student-workspace/screens/StudentDesignPreviewScreen';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{screen:string}>}){
 if(process.env.NODE_ENV!=='development')notFound();
 const {screen}=await params;
 if(!isStudentView(screen))notFound();
 return <StudentDesignPreview key={screen} view={screen}/>;
}
