'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthError, auth, rememberEmail, rememberedEmail } from './auth-client';
import { AuthShell } from './auth-shell';
import { usePreferences } from './preferences';
import type { Copy } from './copy';

export type Mode = 'sign-in'|'sign-up'|'verify-email'|'forgot-password'|'reset-password';
export function errorMessage(error:unknown,t:Copy) {
  if (!(error instanceof AuthError)) return t.unavailable;
  if (error.status===429) return t.rate;
  if (error.status===409) return t.conflict;
  if (error.status===400) return t.invalid;
  if ([401,403].includes(error.status)) return t.denied;
  return t.unavailable;
}
export function PasswordField({label,name='password',newPassword=false,t}: {label:string; name?:string; newPassword?:boolean;t:Copy}) {
  const [show,setShow] = useState(false);
  return <label className="field">{label}<div className="password-wrap">
    <input name={name} type={show?'text':'password'} required maxLength={128} minLength={newPassword?15:undefined}
      autoComplete={newPassword?'new-password':'current-password'} />
    <button type="button" className="show-password" onClick={()=>setShow(!show)} aria-label={show?t.hide:t.show}>{show?t.hide:t.show}</button>
  </div></label>;
}
export function AuthScreen({mode}: {mode:Mode}) {
  const router=useRouter();
  const {locale,t}=usePreferences();
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [resend,setResend]=useState(false);
  const [completed,setCompleted]=useState(false);
  const title=mode==='sign-in'?t.welcome:mode==='sign-up'?t.create:mode==='verify-email'?t.verify:mode==='forgot-password'?t.forgotTitle:t.reset;
  const sub=mode==='sign-in'?t.signInSub:mode==='sign-up'?t.registerSub:mode==='verify-email'?t.verifySub:mode==='forgot-password'?t.forgotSub:t.resetSub;
  const submit=mode==='sign-in'?t.signIn:mode==='sign-up'?t.create:mode==='verify-email'?t.verify:mode==='forgot-password'?t.send:t.reset;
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
      if(mode==='forgot-password'){await auth.forgot(get('email').trim());rememberEmail(get('email').trim());router.push('/reset-password');return;}
      if(get('password')!==get('confirm')){setError(t.mismatch);return;}
      await auth.reset(get('token').trim(),get('password'));setMessage(t.resetDone);setCompleted(true);
    });
  }
  return <AuthShell>
    <div className="form-heading"><h1>{title}</h1><p>{sub}</p></div>
    {mode==='sign-up'&&<p className="staging-note">{t.stage}</p>}
    {message&&<p className="notice" role="status">{message}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    {!completed&&<form onSubmit={onSubmit} className="auth-form">
      <fieldset disabled={busy}>
        {mode==='sign-up'&&<label className="field">{t.name}<input name="name" autoComplete="name" required maxLength={120}/></label>}
        {['sign-in','sign-up','forgot-password'].includes(mode)&&<label className="field">{t.email}<input name="email" type="email" autoComplete="email" required maxLength={320} dir="ltr" placeholder="you@example.com"/></label>}
        {['verify-email','reset-password'].includes(mode)&&<label className="field">{mode==='verify-email'?t.token:t.recovery}<input name="token" type="text" autoComplete="off" spellCheck={false} required minLength={43} maxLength={100} dir="ltr"/><small>{t.codeHint}</small></label>}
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
    <div className="secondary-actions">
      {mode==='sign-in'?<>{t.newHere} <Link href="/sign-up">{t.create}</Link></>:<Link href="/sign-in">{mode==='sign-up'?t.already+' '+t.signIn:t.backSignIn}</Link>}
    </div>
  </AuthShell>;
}
