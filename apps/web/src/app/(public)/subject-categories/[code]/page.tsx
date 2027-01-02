import { notFound } from 'next/navigation';
import { SubjectCategoryScreen } from '@/features/discovery/screens/SubjectCategoryScreen';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{code:string}>}){
 if(!discoveryWebEnabled())notFound();
 const {code}=await params;
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code)||code.length>64)notFound();
 return <SubjectCategoryScreen code={code}/>;
}
