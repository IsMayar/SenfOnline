'use client';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { teacherAdminCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { AdminAuthFrame } from '@/features/admin-workspace/components/AdminShell';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { auth } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';

export function AdminSignInScreen(){
 const {locale,t}=usePreferences(),c=teacherAdminCopy[locale],router=useRouter();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[step,setStep]=useState<'credentials'|'mfa'>('credentials');
 // The existing API verifies password and MFA atomically. Credentials remain in
 // the mounted form only, never in URL, local storage or a new API endpoint.
 const lock=useRef(false),credentials=useRef<HTMLDivElement>(null);
 async function login(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current)return;
  const form=e.currentTarget;
  if(step==='credentials'){if(!form.reportValidity())return;setError('');setStep('mfa');return;}
  const data=new FormData(form),code=String(data.get('mfaCode')??'').trim();
  if(!/^\d{6}$/.test(code)){setError(c.invalidCode);return;}
  lock.current=true;setBusy(true);setError('');
  try{
   await auth.login(String(data.get('email')??''),String(data.get('password')??''),code);
   const account=await auth.getAccount();
   if(!account.roles.includes('ADMIN')){await auth.logout();setError(c.denied);setStep('credentials');return;}
   router.replace('/admin');
  }catch(e){setError(errorMessage(e,t));setStep('credentials');}
  finally{form.reset();lock.current=false;setBusy(false);}
 }
 return <AdminAuthFrame><h1>{step==='credentials'?c.staffSignIn:'Verify administrator'}</h1><p>{step==='credentials'?c.staffHint:'Enter the verification code from your configured authenticator.'}</p>
 {error&&<p className="error" role="alert">{error}</p>}
 <form onSubmit={login}>
 <div ref={credentials} hidden={step!=='credentials'} className="admin-auth-credentials"><label className="field">{t.email}<input name="email" type="email" autoComplete="username" maxLength={320} required dir="ltr" placeholder="admin@example.com"/></label><PasswordField name="password" label={t.password} t={t}/></div>
 {step==='mfa'&&<label className="field">{c.code}<input name="mfaCode" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} autoComplete="one-time-code" placeholder="000 000" required dir="ltr"/></label>}
 <button className="student-btn" type="submit" disabled={busy}>{busy?t.busy:step==='credentials'?c.signIn:'Verify'}</button>
 {step==='mfa'?<button className="admin-auth-back" type="button" disabled={busy} onClick={()=>{const form=credentials.current?.closest('form');form?.reset();setStep('credentials');setError('');}}>← {t.backSignIn}</button>:<p className="staging-note">{c.staging}</p>}
 </form></AdminAuthFrame>;
}
