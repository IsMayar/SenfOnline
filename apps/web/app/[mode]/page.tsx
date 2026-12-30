import { notFound } from 'next/navigation';
import { AuthScreen, type Mode } from '../../src/auth-screen';

const modes = ['sign-in','sign-up','verify-email','forgot-password','reset-password'] as const;
export function generateStaticParams() { return modes.map(mode=>({mode})); }
export default async function AuthPage({params}: {params:Promise<{mode:string}>}) {
  const {mode}=await params;
  if (!modes.includes(mode as Mode)) notFound();
  return <AuthScreen key={mode} mode={mode as Mode}/>;
}
