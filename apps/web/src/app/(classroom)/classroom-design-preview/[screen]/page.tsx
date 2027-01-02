import { notFound } from 'next/navigation';
import { isClassroomView } from '@/features/classroom/lib/classroom-design';
import { ClassroomDesignPreview } from '@/features/classroom/screens/ClassroomDesignPreviewScreen';
export const dynamic = 'force-dynamic';
export default async function Page({params}:{params:Promise<{screen:string}>}){
 if(process.env.NODE_ENV!=='development')notFound();
 const {screen}=await params;
 if(!isClassroomView(screen))notFound();
 return <ClassroomDesignPreview key={screen} view={screen}/>;
}
