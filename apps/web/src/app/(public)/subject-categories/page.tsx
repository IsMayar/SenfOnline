import { notFound } from 'next/navigation';
import { SubjectCategoriesScreen } from '@/features/discovery/screens/SubjectCategoriesScreen';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default function Page(){if(!discoveryWebEnabled())notFound();return <SubjectCategoriesScreen/>;}
