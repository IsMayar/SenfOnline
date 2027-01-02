import { notFound } from 'next/navigation';
import { StatusScreen } from '@/features/public-information/screens/StatusScreen';
export default function Page(){if(process.env.NODE_ENV!=='development')notFound();return <StatusScreen kind="maintenance"/>;}
