'use client';
import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { teacherAdminCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/preferences-store';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { PasswordField } from '@/features/auth/components/PasswordField';
import { auth } from '@/features/auth/api/web-auth-client';
import { errorMessage } from '@/features/auth/lib/auth-error';

export function AdminStaffSignIn(){
  const {locale,t}=usePreferences(),c=teacherAdminCopy[locale],router=useRouter();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const lock=useRef(false);
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current)return;
    const form=e.currentTarget,data=new FormData(form);
    const code=String(data.get('mfaCode')??'').trim();
    if(!/^\d{6}$/.test(code)){setError(c.invalidCode);return;}
    lock.current=true;setBusy(true);setError('');
    try{
      await auth.login(String(data.get('email')??''),String(data.get('password')??''),code);
      const account=await auth.getAccount();
      if(!account.roles.includes('ADMIN')){await auth.logout();setError(c.denied);return;}
      router.replace('/admin/teacher-applications');
    }catch(error){setError(errorMessage(error,t));}
    finally{form.reset();lock.current=false;setBusy(false);}
  }
  return <AuthShell><div className="form-heading"><h1>{c.staffSignIn}</h1><p>{c.staffHint}</p></div>
    <p className="staging-note">{c.staging}</p>{error&&<p className="error" role="alert">{error}</p>}
    <form className="auth-form" onSubmit={login}><fieldset disabled={busy}>
      <label className="field">{t.email}<input name="email" type="email" autoComplete="username" maxLength={320} required dir="ltr"/></label>
      <PasswordField name="password" label={t.password} t={t}/>
      <label className="field">{c.code}<input name="mfaCode" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} autoComplete="one-time-code" required dir="ltr"/></label>
      <button className="primary" type="submit">{busy?t.busy:c.signIn}</button>
    </fieldset></form>
  </AuthShell>;
}
