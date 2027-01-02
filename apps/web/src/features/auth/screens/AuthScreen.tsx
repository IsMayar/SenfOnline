'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/api/web-api-client';
import { rememberEmail, rememberedEmail } from '../lib/remembered-email';
import { errorMessage } from '@/lib/api/api-error-message';
import { recoveryFlow } from '../lib/recovery-flow';
import { PasswordField } from '../components/PasswordField';
import { AuthHeading, AuthShell } from '../components/AuthShell';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { authDesignCopy } from '../lib/auth-design-copy';
import { maskEmail, needsGuardian, rememberTeacherIntent, teacherRegistrationIntent } from '../lib/registration-intent';

export type Mode = 'sign-in'|'sign-up'|'verify-email'|'forgot-password'|'verify-recovery-token'|'reset-password'|'guardian';
export function AuthScreen({mode,initialTeacher=false,teacherEnabled=false,preview=false}: {mode:Mode;initialTeacher?:boolean;teacherEnabled?:boolean;preview?:boolean}) {
  const router=useRouter();
  const {locale,t}=usePreferences(), c=authDesignCopy[locale];
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [resend,setResend]=useState(false),[completed,setCompleted]=useState(false);
  const [teacher,setTeacher]=useState(initialTeacher),[age,setAge]=useState('');
  const [emailMask,setEmailMask]=useState(()=>preview?'a•••••@example.com':maskEmail(rememberedEmail()));
  const [guardianHelp,setGuardianHelp]=useState(false);
  const lock=useRef(false);
  const recovery=mode==='verify-recovery-token',reset=mode==='reset-password',register=mode==='sign-up',verify=mode==='verify-email',code=verify||recovery;
  const canReset=preview||!reset||completed||recoveryFlow.getToken()!==null;
  useEffect(()=>{
    if(!canReset)router.replace('/verify-recovery-token');
  },[canReset,router]);
  const title=mode==='sign-in'?t.welcome:register?t.create:verify?t.verify:mode==='forgot-password'?t.forgotTitle:recovery?(locale==='en'?'Enter recovery token':t.verifyRecovery):mode==='guardian'?c.guardianTitle:c.newPasswordTitle;
  const sub=mode==='sign-in'?c.signInIntro:register?c.registerIntro:verify?t.verifySub:mode==='forgot-password'?t.forgotSub:recovery?t.verifyRecoverySub:mode==='guardian'?c.guardianIntro:c.resetIntro;
  const submit=mode==='sign-in'?t.signIn:register?(teacher?c.createTeacher:c.createStudent):verify?c.verifyAction:mode==='forgot-password'?t.send:recovery?t.continueRecovery:t.reset;

  async function run(task:()=>Promise<void>) {
    if(lock.current||preview)return;
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{await task();}catch(e){setError(errorMessage(e,t));}finally{lock.current=false;setBusy(false);}
  }
  async function onSubmit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(preview)return;
    const data=new FormData(e.currentTarget),get=(key:string)=>String(data.get(key)??'');
    await run(async()=>{
      if(mode==='sign-in'){
        await auth.login(get('email'),get('password'));
        const destination=teacherEnabled&&teacherRegistrationIntent()?'/account/teacher-application':'/account';
        rememberTeacherIntent(false);rememberEmail('');router.replace(destination);return;
      }
      if(register){
        if(!teacher&&age!=='adult'){if(needsGuardian(age))router.push('/guardian-required');else setError(t.invalid);return;}
        if(!data.has('terms')){setError(t.invalid);return;}
        await auth.register({displayName:get('name').trim(),email:get('email').trim(),password:get('password'),locale,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'});
        rememberTeacherIntent(teacher);rememberEmail(get('email').trim());router.push('/verify-email');return;
      }
      if(verify){await auth.verify(get('token').trim());setMessage(t.verified);setCompleted(true);return;}
      if(mode==='forgot-password'){recoveryFlow.clear();await auth.forgot(get('email').trim());rememberEmail(get('email').trim());router.push('/verify-recovery-token');return;}
      if(recovery){if(await recoveryFlow.verify(get('token').trim(),auth.verifyResetToken))router.replace('/reset-password');return;}
      if(get('password')!==get('confirm')){setError(t.mismatch);return;}
      const token=recoveryFlow.getToken();
      if(!token){router.replace('/verify-recovery-token');return;}
      await auth.reset(token,get('password'));recoveryFlow.clear();rememberEmail('');setMessage(t.resetDone);setCompleted(true);
    });
  }
  function resendToken(){
    if(!rememberedEmail()){setResend(true);return;}
    void run(async()=>{if(recovery)await auth.forgot(rememberedEmail());else await auth.resend(rememberedEmail());setMessage(t.emailSent);});
  }
  const previewTitle=preview&&recovery?'Enter recovery code':title;
  const previewSub=preview&&code?(recovery?'If an account exists, a recovery code was sent to your email.':'Enter the 6-digit code sent to your email.'):preview&&mode==='forgot-password'?'Enter your email address to request a recovery code.':sub;
  return <AuthShell compact={register} teacher={register&&teacher}>
    <AuthHeading title={previewTitle} description={previewSub}/>
    {message&&<p className="notice" role="status">{message}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    {mode==='guardian'?<div className="auth-stacked">
      <p className="notice">{c.guardianNote}</p>
      <button className="primary" type="button" onClick={()=>setGuardianHelp(true)}>{c.guardianAction}</button>
      {guardianHelp&&<><p className="notice" role="status">{c.guardianPending}</p><Link className="secondary" href="/contact-us">{c.contactSupport}</Link></>}
      <Link className="secondary" href="/sign-up">{c.goBack}</Link>
      <div className="secondary-actions"><Link href="/privacy-policy">{c.privacyLearn}</Link></div>
    </div>:<>
      {register&&<div className="auth-role-switch" aria-label={c.registerIntro}>
        <button type="button" aria-pressed={!teacher} disabled={busy} onClick={()=>{setTeacher(false);setAge('');setError('');}}>{c.student}</button>
        <button type="button" aria-pressed={teacher} disabled={busy} onClick={()=>{setTeacher(true);setAge('');setError('');}}>{c.teacher}</button>
      </div>}
      {code&&emailMask&&<p className="auth-mask" dir="ltr">{emailMask}</p>}
      {!completed&&canReset&&<form onSubmit={onSubmit} className="auth-form">
        <fieldset disabled={busy}>
          {register&&!teacher&&<label className="field">{c.age}<select value={age} required onChange={e=>{const value=e.target.value;setAge(value);if(!preview&&needsGuardian(value)){rememberTeacherIntent(false);router.push('/guardian-required');}}}><option value="">{c.selectAge}</option><option value="under13">{c.under13}</option><option value="teen">{c.teen}</option><option value="adult">{c.adult}</option></select></label>}
          {register&&<label className="field">{t.name}<input name="name" autoComplete="name" required maxLength={120} placeholder={c.namePlaceholder}/></label>}
          {(mode==='sign-in'||register||mode==='forgot-password')&&<label className="field">{t.email}<input name="email" type="email" autoComplete="email" required maxLength={320} dir="ltr" placeholder="you@example.com"/></label>}
          {code&&(preview?<div className="auth-otp-preview" aria-label="Six-digit code mockup">{Array.from({length:6},(_,i)=><span key={i}>—</span>)}</div>:<label className="field">{verify?t.token:t.recovery}<input name="token" type="text" autoComplete="off" spellCheck={false} required minLength={43} maxLength={100} dir="ltr"/><small>{t.codeHint}</small></label>)}
          {(mode==='sign-in'||register||reset)&&<PasswordField label={reset?t.newPassword:t.password} newPassword={mode!=='sign-in'} placeholder={reset?c.enterNewPassword:register?c.createPassword:c.enterPassword} t={t}/>}
          {mode==='sign-in'&&<Link href="/forgot-password" className="forgot-link">{t.forgot}</Link>}
          {register&&<><small>{t.passwordHint}</small>{teacher&&<p className="notice">{c.teacherApproval}</p>}<label className="auth-check"><input name="terms" type="checkbox" required/><span>{c.termsAgreement}</span></label></>}
          {reset&&<><PasswordField name="confirm" label={t.confirm} newPassword placeholder={c.repeatPassword} t={t}/>{!preview&&<small>{t.passwordHint}</small>}</>}
          <button type="submit" className="primary" disabled={busy}>{busy?t.busy:preview&&mode==='forgot-password'?'Send recovery code':submit}</button>
        </fieldset>
      </form>}
      {code&&!completed&&<>
        <div className="secondary-actions"><button type="button" className="text-button" disabled={busy} onClick={resendToken}>{preview?'Didn’t receive a code? Resend code':c.resendLabel}</button></div>
        {resend&&<form className="auth-form auth-stacked" onSubmit={e=>{e.preventDefault();const email=String(new FormData(e.currentTarget).get('email')??'').trim();void run(async()=>{if(recovery)await auth.forgot(email);else await auth.resend(email);rememberEmail(email);setEmailMask(maskEmail(email));setMessage(t.emailSent);setResend(false);});}}>
          <label className="field">{t.email}<input name="email" required type="email" maxLength={320} dir="ltr"/></label><button className="secondary" disabled={busy}>{t.resend}</button>
        </form>}
        <div className="secondary-actions">{recovery?<Link href="/forgot-password" onClick={()=>recoveryFlow.clear()}>{c.differentEmail}</Link>:<button className="text-button" type="button" onClick={()=>setResend(true)}>{c.differentEmail}</button>}</div>
      </>}
      {(!code||completed)&&<div className="secondary-actions">
        {mode==='sign-in'?<Link href="/sign-up">{t.newHere} {t.create}</Link>:<Link href="/sign-in" onClick={()=>{if(recovery||reset)recoveryFlow.clear();}}>{register?t.already+' '+t.signIn:t.backSignIn}</Link>}
      </div>}
    </>}
    {!preview&&register&&<p className="auth-stage-caption">{t.stage}</p>}
  </AuthShell>;
}
