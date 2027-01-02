import { notFound } from 'next/navigation';
import { DiscoveryDirectoryScreen } from '@/features/discovery/screens/DiscoveryDirectoryScreen';
import { discoveryWebEnabled } from '@/server/config/discovery-route-policy';
export const dynamic='force-dynamic';
export default function Page(){if(!discoveryWebEnabled())notFound();return <DiscoveryDirectoryScreen kind="teachers"/>;}
