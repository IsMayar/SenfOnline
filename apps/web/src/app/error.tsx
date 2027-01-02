'use client';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { StatusScreen } from '@/features/public-information/screens/StatusScreen';
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){return <PublicShell><StatusScreen kind="error" retry={reset}/></PublicShell>;}
