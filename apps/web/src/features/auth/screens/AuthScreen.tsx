'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/api/web-api-client';
import { rememberEmail, rememberedEmail } from '../lib/remembered-email';
import { errorMessage } from '@/lib/api/api-error-message';
import { recoveryFlow } from '../lib/recovery-flow';
import { PasswordField } from '../components/PasswordField';
import { AuthShell } from '../components/AuthShell';
import { usePreferences } from '@/features/preferences/state/preferences-store';

export type Mode = 'sign-in'|'sign-up'|'verify-email'|'forgot-password'|'verify-recovery-token'|'reset-password';
export function AuthScreen({mode}: {mode:Mode}) {
  const router=useRouter();
  const {locale,t}=usePreferences();
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [resend,setResend]=useState(false);
  const [completed,setCompleted]=useState(false);
  const recovery = mode==='verify-recovery-token';
  const reset = mode==='reset-password';
  const canReset = !reset || completed || recoveryFlow.getToken() !== null;
  useEffect(() => {
    if (!canReset) router.replace('/verify-recovery-token');
  }, [canReset, router]);
  const title=mode==='sign-in'?t.welcome:mode==='sign-up'?t.create:mode==='verify-email'?t.verify:mode==='forgot-password'?t.forgotTitle:recovery?t.verifyRecovery:t.newPassword;
  const sub=mode==='sign-in'?t.signInSub:mode==='sign-up'?t.registerSub:mode==='verify-email'?t.verifySub:mode==='forgot-password'?t.forgotSub:recovery?t.verifyRecoverySub:t.resetSub;
  const submit=mode==='sign-in'?t.signIn:mode==='sign-up'?t.create:mode==='verify-email'?t.verify:mode==='forgot-password'?t.send:recovery?t.continueRecovery:t.reset;
  async function run(task:()=>Promise<void>) {
    if(busy)return;
    setBusy(true);setError('');setMessage('');
    try{await task();}catch(e){setError(errorMessage(e,t));}finally{setBusy(false);}
  }
  async function onSubmit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data=new FormData(e.currentTarget),get=(key:string)=>String(data.get(key)??'');
    await run(async()=>{
      if(mode==='sign-in'){await auth.login(get('email'),get('password'));router.replace('/account');return;}
      if(mode==='sign-up'){
        if(get('password')!==get('confirm')) {setError(t.mismatch);return;}
        await auth.register({displayName:get('name').trim(),email:get('email').trim(),password:get('password'),locale,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
        rememberEmail(get('email').trim());router.push('/verify-email');return;
      }
      if(mode==='verify-email'){await auth.verify(get('token').trim());setMessage(t.verified);setCompleted(true);return;}
      if(mode==='forgot-password'){recoveryFlow.clear();await auth.forgot(get('email').trim());rememberEmail(get('email').trim());router.push('/verify-recovery-token');return;}
      if(recovery){if(await recoveryFlow.verify(get('token').trim(),auth.verifyResetToken))router.replace('/reset-password');return;}
      if(get('password')!==get('confirm')){setError(t.mismatch);return;}
      const token=recoveryFlow.getToken();
      if(!token){router.replace('/verify-recovery-token');return;}
      await auth.reset(token,get('password'));recoveryFlow.clear();setMessage(t.resetDone);setCompleted(true);
    });
  }
  return <AuthShell>
    <div className="form-heading"><h1>{title}</h1><p>{sub}</p></div>
    {mode==='sign-up'&&<p className="staging-note">{t.stage}</p>}
    {message&&<p className="notice" role="status">{message}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    {!completed&&canReset&&<form onSubmit={onSubmit} className="auth-form">
      <fieldset disabled={busy}>
        {mode==='sign-up'&&<label className="field">{t.name}<input name="name" autoComplete="name" required maxLength={120}/></label>}
        {['sign-in','sign-up','forgot-password'].includes(mode)&&<label className="field">{t.email}<input name="email" type="email" autoComplete="email" required maxLength={320} dir="ltr" placeholder="you@example.com"/></label>}
        {(mode==='verify-email'||recovery)&&<label className="field">{mode==='verify-email'?t.token:t.recovery}<input name="token" type="text" autoComplete="off" spellCheck={false} required minLength={43} maxLength={100} dir="ltr"/><small>{t.codeHint}</small></label>}
        {['sign-in','sign-up','reset-password'].includes(mode)&&<PasswordField label={mode==='reset-password'?t.newPassword:t.password} newPassword={mode!=='sign-in'} t={t}/>}
        {mode==='sign-in'&&<Link href="/forgot-password" className="forgot-link">{t.forgot}</Link>}
        {(mode==='sign-up'||mode==='reset-password')&&<><PasswordField name="confirm" label={t.confirm} newPassword t={t}/><small>{t.passwordHint}</small></>}
        <button type="submit" className="primary" disabled={busy}>{busy?t.busy:submit}</button>
      </fieldset>
    </form>}
    {mode==='verify-email'&&!completed&&<div className="secondary-actions">
      {!resend&&<button className="text-button" disabled={busy} onClick={()=>{if(rememberedEmail())void run(async()=>{await auth.resend(rememberedEmail());setMessage(t.emailSent);});else setResend(true);}}>{t.resend}</button>}
      {resend&&<form className="auth-form" onSubmit={e=>{e.preventDefault();const email=String(new FormData(e.currentTarget).get('email')??'');void run(async()=>{await auth.resend(email);rememberEmail(email);setMessage(t.emailSent);setResend(false);});}}>
        <label className="field">{t.email}<input name="email" required type="email" dir="ltr"/></label><button className="secondary" disabled={busy}>{t.resend}</button>
      </form>}
    </div>}
    {(recovery||reset)&&!completed&&<div className="secondary-actions"><Link href="/forgot-password" onClick={()=>recoveryFlow.clear()}>{t.forgotTitle}</Link>{reset&&<Link href="/verify-recovery-token" onClick={()=>recoveryFlow.clear()}>{t.verifyRecovery}</Link>}</div>}
    <div className="secondary-actions">
      {mode==='sign-in'?<>{t.newHere} <Link href="/sign-up">{t.create}</Link></>:<Link href="/sign-in" onClick={()=>{if(recovery||reset)recoveryFlow.clear();}}>{mode==='sign-up'?t.already+' '+t.signIn:t.backSignIn}</Link>}
    </div>
  </AuthShell>;
}
