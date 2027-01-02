import { notFound } from 'next/navigation';
import { isDiscoveryId } from '@senfonline/api-client';
import { TeacherDiscoveryDetailScreen } from '@/features/discovery/screens/TeacherDiscoveryDetailScreen';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{id:string}>}){
  if(!discoveryWebEnabled())notFound();const {id}=await params;if(!isDiscoveryId(id))notFound();return <TeacherDiscoveryDetailScreen id={id}/>;
}
