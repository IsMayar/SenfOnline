import { notFound } from 'next/navigation';
import { isAdminView } from '@/features/admin-workspace/lib/admin-design';
import { AdminDesignPreview } from '@/features/admin-workspace/screens/AdminDesignPreviewScreen';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{screen:string}>}){
 if(process.env.NODE_ENV!=='development')notFound();
 const {screen}=await params;
 if(!isAdminView(screen))notFound();
 return <AdminDesignPreview key={screen} view={screen}/>;
}
