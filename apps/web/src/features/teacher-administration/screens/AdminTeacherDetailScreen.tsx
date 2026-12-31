'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TeacherActivation, TeacherReviewDetail } from '@senfonline/api-client';
import { teacherAdminCopy, teacherCopy } from '@senfonline/i18n';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { auth, WebApiError } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';
import { adminTeacher } from '../api/teacher-administration-client';
import { availableActions, validAction, reviewReasons, revokeReasons, type AdminAction } from '../lib/review-actions';

export function AdminTeacherDetailScreen({id}:{id:string}){
  const {locale,t}=usePreferences(),c=teacherAdminCopy[locale],teach=teacherCopy[locale],router=useRouter();
  const [detail,setDetail]=useState<TeacherReviewDetail|null>(null),[activation,setActivation]=useState<TeacherActivation|null>(null);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[loading,setLoading]=useState(true);
  const [action,setAction]=useState<AdminAction|null>(null),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0),[stale,setStale]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let cancelled=false;
    async function load(){
      try{
        const user=await auth.getAccount();
        if(!user.roles.includes('ADMIN'))throw new WebApiError(403);
        const data=await adminTeacher.detail(id);
        if(!data.stagingOnly)throw new WebApiError(403);
        if(cancelled)return;
        setDetail(data);
        if(data.status==='APPROVED'){
          try{
            const info=await adminTeacher.activation(id);
            if(!cancelled&&(!info.profile||(info.profile.stagingOnly&&!info.profile.publicVisible)))setActivation(info);
          }catch{ /* Review is readable independently of activation. */ }
        }
      }catch(e){
        if(cancelled)return;
        if(e instanceof WebApiError&&e.status===401)router.replace('/admin/sign-in');
        else setError(e instanceof WebApiError&&e.status===403?c.denied:errorMessage(e,t));
      }finally{if(!cancelled)setLoading(false);}
    }
    void load();return()=>{cancelled=true;};
  },[id,attempt,router,c,t]);
  function reload(){setDetail(null);setActivation(null);setError('');setMessage('');setAction(null);setLoading(true);setStale(false);setAttempt(x=>x+1);}
  const reasons:Record<string,string>={QUALIFICATIONS_ACCEPTED:teach.accepted,QUALIFICATIONS_INSUFFICIENT:teach.insufficient,INELIGIBLE:teach.ineligible,INFORMATION_INCOMPLETE:teach.incomplete,ELIGIBILITY_LOST:c.eligibilityLost,POLICY_VIOLATION:c.policyViolation,USER_REQUEST:c.userRequest,REVIEW_REQUIRED:c.reviewRequired};
  const labels={SUBMITTED:teach.submitted,APPROVED:teach.approved,REJECTED:teach.rejected};
  const hints={approve:c.approveHint,reject:c.rejectHint,activate:c.activateHint,revoke:c.revokeHint};
  const confirms={approve:c.confirmApprove,reject:c.confirmReject,activate:c.confirmActivate,revoke:c.confirmRevoke};
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(lock.current||!detail||!action||stale||!availableActions(detail,activation).includes(action))return;
    const form=e.currentTarget,data=new FormData(form);
    const code=String(data.get('mfaCode')??''),reason=action==='approve'?'QUALIFICATIONS_ACCEPTED':action==='activate'?'':String(data.get('reason')??'');
    form.reset();
    if(!validAction(action,reason,code)){setError(c.invalidCode);return;}
    lock.current=true;setBusy(true);setError('');setMessage('');
    try{
      if(action==='approve'||action==='reject'){
        const updated=await adminTeacher.decide(id,detail.version,action==='approve'?'APPROVED':'REJECTED',reason,code);
        setDetail(updated);setActivation(null);
        if(updated.status==='APPROVED'){
          try{const info=await adminTeacher.activation(id);if(!info.profile||(info.profile.stagingOnly&&!info.profile.publicVisible))setActivation(info);}catch{/* Review succeeded; reload activation separately. */}
        }
      }else if(action==='activate'&&activation){
        setActivation(await adminTeacher.activate(id,activation.applicationVersion,code));
      }else if(action==='revoke'&&activation?.profile){
        setActivation(await adminTeacher.revoke(id,activation.profile.version,reason,code));
      }
      setMessage(c.success);
    }catch(e){
      if(e instanceof WebApiError&&e.status===401){router.replace('/admin/sign-in');return;}
      if(e instanceof WebApiError&&e.status===403&&e.code==='MFA_REQUIRED')setError(c.mfaRequired);
      else {setError(errorMessage(e,t));setStale(true);}
    }finally{setAction(null);lock.current=false;setBusy(false);}
  }
  const fields=detail?[[teach.headline,detail.headline],[teach.biography,detail.biography],[teach.qualifications,detail.qualificationsSummary],[teach.experience,detail.yearsExperience],[teach.subjects,detail.subjects.join(', ')],[teach.languages,detail.languages.join(', ')]]: [];
  const profile=activation?.profile;
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><Link className="secondary" href="/admin/teacher-applications">{c.back}</Link></header>
    <div className="teacher-content">
      <header className="teacher-heading"><h1>{c.view}</h1><p>{c.staging}</p></header>
      <button className="secondary" disabled={busy||loading} onClick={reload}>{c.reload}</button>
      {loading&&<p role="status">{t.checking}</p>}
      {error&&<p className="error" role="alert">{error}</p>}
      {message&&<p className="notice" role="status">{message}</p>}
      {detail&&<><section className="panel">
        <h2>{teach.details}</h2><span className={'teacher-status-badge status-'+detail.status.toLowerCase()}>{labels[detail.status]}</span>
        <dl className="admin-details"><dt>{c.id}</dt><dd dir="ltr">{detail.id}</dd>
        <dt>{c.submittedAt}</dt><dd>{new Date(detail.submittedAt).toLocaleString(locale)}</dd>
        {detail.decidedAt&&<><dt>{c.decidedAt}</dt><dd>{new Date(detail.decidedAt).toLocaleString(locale)}</dd></>}
        {detail.decisionCode&&<><dt>{teach.reason}</dt><dd>{reasons[detail.decisionCode]??teach.empty}</dd></>}
        {fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd dir="auto">{value??teach.empty}</dd></div>)}</dl>
      </section>
      {detail.status==='APPROVED'&&<section className="panel"><h2>{c.activation}</h2>
        {!activation?<p>{c.unavailable}</p>:<><p>{profile?(profile.status==='ACTIVE'?c.active:c.revoked):c.notActivated}</p>
        {profile?.stagingOnly&&!profile.publicVisible&&<><p dir="auto">{profile.displayName}</p>{profile.revocationReason&&<p>{reasons[profile.revocationReason]??teach.empty}</p>}</>}</>}
      </section>}
      {!stale&&!loading&&availableActions(detail,activation).length>0&&<section className="panel">
        <div className="admin-filter">{availableActions(detail,activation).map(a=><button className={a==='reject'||a==='revoke'?'secondary':'primary'} key={a} disabled={busy} onClick={()=>{setAction(a);setError('');setMessage('');}}>{c[a]}</button>)}</div>
        {action&&<form key={action} className="auth-form" onSubmit={submit}><fieldset disabled={busy}>
          <h3>{confirms[action]}</h3><p>{hints[action]}</p>
          {(action==='reject'||action==='revoke')&&<label className="field">{c.reason}<select name="reason" defaultValue="" required><option value="" disabled>{c.chooseReason}</option>{(action==='reject'?reviewReasons:revokeReasons).map(r=><option key={r} value={r}>{reasons[r]}</option>)}</select></label>}
          <label className="field">{c.freshCode}<input name="mfaCode" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} autoComplete="one-time-code" required dir="ltr"/></label>
          <button type="submit" className="primary">{busy?t.busy:confirms[action]}</button><button type="button" className="secondary" onClick={()=>setAction(null)}>{teach.cancel}</button>
        </fieldset></form>}
      </section>}</>}
    </div>
  </main>;
}
