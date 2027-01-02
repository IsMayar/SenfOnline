import { HelpCenterScreen } from '@/features/public-information/screens/HelpCenterScreen';
export default async function Page({searchParams}:{searchParams:Promise<{topic?:string|string[]}>}){
 const {topic}=await searchParams; const selected=typeof topic==='string'?topic:'';
 return <HelpCenterScreen key={selected} initialTopic={selected}/>;
}
