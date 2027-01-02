'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TeacherApplication, TeacherDraft, TeacherProfile } from '@senfonline/api-client';
import { teacherCopy, type TeacherCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { auth, WebApiError } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';
import { teacher } from '../api/teacher-application-client';
import { isTeacherApplicationComplete, parseTeacherApplicationDraft, toTeacherApplicationFields, type TeacherApplicationFields } from '@senfonline/api-client';
import { AuthHeading, AuthProgress, AuthShell } from '@/features/auth/components/AuthShell';
import { authDesignCopy } from '@/features/auth/lib/auth-design-copy';

type LoadState='loading'|'missing'|'ready'|'denied'|'failed';
type Action='submit'|'withdraw';
type PreviewState='profile'|'background'|'review'|'pending'|'changes'|'approved'|'rejected';

const sample:TeacherApplication={
  id:'preview',status:'DRAFT',version:1,createdAt:'',updatedAt:'',submittedAt:null,decidedAt:null,withdrawnAt:null,decisionCode:null,
  headline:'Mathematics teacher',biography:'',qualificationsSummary:'Bachelor’s degree',yearsExperience:8,subjects:['Mathematics','Algebra'],languages:['Pashto','English']
};
function Details({value,displayName,c,preview=false}:{value:TeacherDraft;displayName:string;c:TeacherCopy;preview?:boolean}){
  const {locale}=usePreferences(),d=authDesignCopy[locale];
  const rows=[
    [d.displayName,displayName||c.empty],[c.subjects,value.subjects.join(', ')||c.empty],[c.languages,value.languages.join(', ')||c.empty],
    [c.experience,value.yearsExperience===null?c.empty:preview?value.yearsExperience+' years':String(value.yearsExperience)],
    ...(preview?[['Teaching format','Private lessons']]:[[c.headline,value.headline||c.empty]]),[c.qualifications,value.qualificationsSummary||c.empty],
    ...(preview?[['Documents','None requested']]:[[c.biography,value.biography||c.empty]])
  ];
  return <dl className="auth-review-list">{rows.map(([label,content])=><div key={label}><dt>{label}</dt><dd>{content}</dd></div>)}</dl>;
}
function StatusIcon({status}:{status:string}){
  const warning=status==='changes'||status==='REJECTED'||status==='WITHDRAWN';
  return <div className={'auth-status-icon'+(warning?' warning':'')} aria-hidden>{status==='APPROVED'?'✓':warning?'!':<svg width="52%" height="52%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></svg>}</div>;
}

export function TeacherApplicationScreen({preview}:{preview?:PreviewState}={}){
  const {locale,t}=usePreferences(),c=teacherCopy[locale],d=authDesignCopy[locale],router=useRouter();
  const initialStep=preview==='background'?2:preview==='review'?3:1;
  const sampleStatus=preview==='pending'?'SUBMITTED':preview==='approved'?'APPROVED':preview==='rejected'?'REJECTED':'DRAFT';
  const [load,setLoad]=useState<LoadState>(preview?'ready':'loading'),[attempt,setAttempt]=useState(0);
  const [eligible,setEligible]=useState(!!preview),[app,setApp]=useState<TeacherApplication|null>(preview?{...sample,status:sampleStatus}:null);
  const [profile,setProfile]=useState<TeacherProfile|null>(null),[name,setName]=useState(preview?'Omar K.':'');
  const [fields,setFields]=useState<TeacherApplicationFields|null>(preview?toTeacherApplicationFields(preview==='profile'?{...sample,headline:'',subjects:[],languages:[]}:preview==='background'?{...sample,yearsExperience:null,qualificationsSummary:null}:sample):null);
  const [step,setStep]=useState<1|2|3>(initialStep),[accepted,setAccepted]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [confirmation,setConfirmation]=useState<Action|null>(null),[stale,setStale]=useState(false);
  const inFlight=useRef(false);
  const dirty=!!(app&&fields&&JSON.stringify(fields)!==JSON.stringify(toTeacherApplicationFields(app)));

  useEffect(()=>{
    if(preview)return;
    let cancelled=false;
    async function fetchApplication(){
      try{
        const account=await auth.getAccount();
        if(cancelled)return;
        setEligible(account.eligibilityState==='ELIGIBLE');setName(account.displayName);
        try{
          const result=await teacher.read();
          if(cancelled)return;
          setApp(result);setFields(toTeacherApplicationFields(result));setLoad('ready');
          if(result.status==='APPROVED'&&account.roles.includes('TEACHER')){
            try{
              const p=await teacher.profile();
              if(!cancelled&&p.status==='ACTIVE'&&p.stagingOnly&&!p.publicVisible)setProfile(p);
            }catch(e){
              if(!cancelled&&e instanceof WebApiError&&e.status===401){setApp(null);setFields(null);setProfile(null);setLoad('denied');router.replace('/sign-in');}
            }
          }
        }catch(e){
          if(cancelled)return;
          if(e instanceof WebApiError&&e.status===404&&e.code==='APPLICATION_NOT_FOUND')setLoad('missing');
          else if(e instanceof WebApiError&&e.status===403)setLoad('denied');
          else throw e;
        }
      }catch(e){
        if(cancelled)return;
        if(e instanceof WebApiError&&e.status===401)router.replace('/sign-in');
        else setLoad('failed');
      }
    }
    void fetchApplication();return()=>{cancelled=true;};
  },[attempt,router,preview]);

  async function run(task:()=>Promise<TeacherApplication>,success='',after?:()=>void){
    if(preview||inFlight.current||stale)return;
    inFlight.current=true;setBusy(true);setError('');setMessage('');setConfirmation(null);
    try{
      const result=await task();setApp(result);setFields(toTeacherApplicationFields(result));setLoad('ready');setMessage(success);after?.();
    }catch(e){
      if(e instanceof WebApiError&&e.status===401){setApp(null);setFields(null);setProfile(null);setLoad('denied');router.replace('/sign-in');}
      else{setError(e instanceof WebApiError&&e.status===403?c.unavailable:errorMessage(e,t));setStale(true);}
    }finally{inFlight.current=false;setBusy(false);}
  }
  function reload(){
    if(preview||busy||(dirty&&!window.confirm(c.reloadConfirm)))return;
    setStale(false);setLoad('loading');setApp(null);setFields(null);setProfile(null);setMessage('');setError('');setConfirmation(null);setAccepted(false);setAttempt(x=>x+1);
  }
  function update(key:keyof TeacherApplicationFields,value:string){setFields(old=>old?{...old,[key]:value}:old);setConfirmation(null);setMessage('');setAccepted(false);}
  function saveAndAdvance(exit=false){
    if(!app||!fields||busy||stale||!eligible||preview)return;
    const draft=parseTeacherApplicationDraft(fields);if(!draft){setError(c.invalid);return;}
    if(!exit){
      const partial=step===1?!!(draft.headline&&draft.biography&&draft.subjects.length&&draft.languages.length):isTeacherApplicationComplete(draft);
      if(!partial){setError(c.complete);return;}
    }
    const next=()=>{if(exit)router.push('/account');else setStep(step===1?2:3);};
    if(dirty)void run(()=>teacher.save(draft,app.version),'',next);else{setError('');setMessage('');next();}
  }
  function advance(e:FormEvent<HTMLFormElement>){e.preventDefault();saveAndAdvance();}
  function back(){setStep(step===3?2:1);setError('');setMessage('');setAccepted(false);}
  const reasons:Record<string,string>={QUALIFICATIONS_ACCEPTED:c.accepted,QUALIFICATIONS_INSUFFICIENT:c.insufficient,INELIGIBLE:c.ineligible,INFORMATION_INCOMPLETE:c.incomplete};
  const reason=app?.decisionCode?reasons[app.decisionCode]:undefined;
  const canSubmit=!!(app&&app.status==='DRAFT'&&eligible&&!dirty&&isTeacherApplicationComplete(app)&&!busy&&!stale&&accepted);
  const editing=app?.status==='DRAFT'&&preview!=='changes';
  const stepNumber=editing?step:4;
  const status=preview==='changes'?'changes':app?.status??'';
  const statusTitle=status==='SUBMITTED'?d.applicationSubmitted:status==='APPROVED'?d.approvedTitle:status==='REJECTED'?d.notApproved:status==='changes'?d.changesRequested:c.withdrawn;
  const statusLabel=status==='SUBMITTED'?c.submitted:status==='APPROVED'?c.approved:status==='REJECTED'?c.rejected:status==='changes'?d.changesRequested:c.withdrawn;
  const statusSub=status==='SUBMITTED'?(preview?'Your application is awaiting admin review.':c.pending):status==='APPROVED'?(preview?'Your teacher application has been approved.':profile?c.private:c.approval):status==='REJECTED'?c.rejection:status==='changes'?'Review the feedback and update your application.':c.withdrawal;

  return <AuthShell step={load==='ready'?stepNumber:1} compact={load==='ready'&&editing}>
    <div className="auth-stacked">
      {error&&<p className="error" role="alert">{error}</p>}
      {message&&<p className="notice" role="status">{message}</p>}
      {load==='loading'&&<p role="status">{t.checking}</p>}
      {(load==='failed'||load==='denied')&&<><AuthHeading title={c.title} description={load==='denied'?c.unavailable:t.unavailable}/><button className="secondary" onClick={reload}>{t.retry}</button></>}
      {load==='missing'&&<><AuthHeading title={c.missing} description={c.steps}/>{eligible?<button className="primary" disabled={busy||stale} onClick={()=>void run(teacher.create)}>{busy?t.busy:c.create}</button>:<p className="notice">{c.eligible}</p>}<Link href="/account" className="secondary">{t.account}</Link></>}
      {load==='ready'&&app&&editing&&fields&&eligible&&<>
        <AuthProgress step={step}/>
        <AuthHeading title={step===1?d.teachingProfile:step===2?d.background:d.review} description={step===1?d.profileIntro:step===2?d.backgroundIntro:d.reviewIntro}/>
        {step===1&&<form className="auth-form" onSubmit={advance}><fieldset disabled={busy||stale}>
          <label className="field">{preview?'Public display name':d.displayName}<input value={name} readOnly/></label>
          {preview?<label className="field">Profile photo (optional)<input placeholder="Choose image" readOnly/></label>:<label className="field">{c.headline}<input required maxLength={160} value={fields.headline} onChange={e=>update('headline',e.target.value)} placeholder={c.headline}/></label>}
          <label className="field">{c.subjects}<textarea dir="auto" rows={preview?1:2} maxLength={2420} required value={fields.subjects} onChange={e=>update('subjects',e.target.value)} placeholder={preview?'Select subjects':c.subjects}/>{!preview&&<small>{c.labelHint}</small>}</label>
          <label className="field">{c.languages}<textarea dir="auto" rows={preview?1:2} maxLength={2420} required value={fields.languages} onChange={e=>update('languages',e.target.value)} placeholder={preview?'Select any languages':c.languages}/>{!preview&&<small>{c.labelHint}</small>}</label>
          <label className="field">{preview?'Short biography':c.biography}<textarea rows={3} maxLength={2000} required value={fields.biography} onChange={e=>update('biography',e.target.value)} placeholder={preview?'Introduce yourself and your teaching approach.':c.biography}/></label>
          <button className="primary" type="submit">{busy?t.busy:t.continueRecovery}</button>
          <button className="text-button" type="button" onClick={()=>saveAndAdvance(true)}>{d.saveExit}</button>
        </fieldset></form>}
        {step===2&&<form className="auth-form" onSubmit={advance}><fieldset disabled={busy||stale}>
          <label className="field">{preview?'Teaching experience':c.experience}<select required value={fields.experience} onChange={e=>update('experience',e.target.value)}><option value="">{preview?'Select experience':c.experience}</option>{Array.from({length:81},(_,i)=><option value={String(i)} key={i}>{i}</option>)}</select></label>
          <label className="field">{preview?'Education / qualifications':c.qualifications}<textarea rows={preview?1:3} maxLength={2000} required value={fields.qualificationsSummary} onChange={e=>update('qualificationsSummary',e.target.value)} placeholder={preview?'Add relevant qualifications':c.qualifications}/></label>
          {preview&&<><div className="field">Teaching formats<div className="auth-preview-formats"><label><input type="checkbox" defaultChecked/> Private lessons</label><label><input type="checkbox"/> Group courses</label></div></div><div className="field">Supporting documents (if requested)<div className="auth-preview-upload">Choose file<small>PDF or image</small></div></div></>}
          <button className="primary" type="submit">{busy?t.busy:t.continueRecovery}</button>
          <button className="text-button" type="button" onClick={back}>{d.goBack}</button>
          {!preview&&<button className="text-button" type="button" onClick={()=>saveAndAdvance(true)}>{d.saveExit}</button>}
        </fieldset></form>}
        {step===3&&<>
          <Details value={app} displayName={name} c={c} preview={!!preview}/>
          <p className="notice">{preview?'Your teacher profile becomes public only after admin approval.':d.privateProfileNote}</p>
          <label className="auth-check"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)} disabled={busy||stale}/><span>{d.confirmApplication}</span></label>
          <button className="primary" type="button" disabled={!preview&&!canSubmit} onClick={()=>{if(!preview)setConfirmation('submit');}}>{d.submitApplication}</button>
          {!preview&&!isTeacherApplicationComplete(app)&&<small>{c.complete}</small>}
          <button className="text-button" type="button" disabled={busy} onClick={back}>{d.backEdit}</button>
        </>}
      </>}
      {load==='ready'&&app&&editing&&!eligible&&<><AuthHeading title={c.title} description={c.eligible}/><Link href="/account" className="secondary">{t.account}</Link></>}
      {load==='ready'&&app&&!editing&&<>
        <StatusIcon status={status}/>
        <AuthHeading title={statusTitle} description={statusSub}/>
        <p className={'notice'+(['REJECTED','WITHDRAWN','changes'].includes(status)?' auth-warning':'')}>{d.status}: {statusLabel}</p>
        {status==='SUBMITTED'&&<p className="notice">{preview?'You can browse SenfOnline while you wait. Publishing classes will be enabled after approval.':d.approvalReminder}</p>}
        {status==='APPROVED'&&<p className="notice">{preview?'Set up your availability and create your first live class.':profile?c.private:c.profilePending}</p>}
        {status==='changes'&&<p className="notice">Example reviewer feedback: Please add more detail about your teaching experience.</p>}
        {status==='REJECTED'&&(reason||preview)&&<p className="notice">{preview?'Example reviewer feedback: The information provided was insufficient to approve this application.':c.reason+': '+reason}</p>}
        {status==='APPROVED'?<Link className="primary" href="/account">{preview?d.goDashboard:t.account}</Link>:status==='REJECTED'?<><Link className="primary" href="/contact-us">{d.contactSupport}</Link><div className="secondary-actions"><Link href="/">{d.returnHome}</Link></div></>:status==='changes'?<><button className="primary" type="button">{d.updateApplication}</button><div className="secondary-actions"><Link href="/">{d.returnHome}</Link></div></>:<Link className="primary" href="/">{d.returnHome}</Link>}
        {!preview&&<details><summary>{c.details}</summary><Details value={app} displayName={name} c={c}/>{profile&&<><h2>{c.privateProfile}</h2><Details value={profile} displayName={profile.displayName} c={c}/></>}</details>}
      </>}
      {!preview&&app&&(app.status==='DRAFT'||app.status==='SUBMITTED')&&<div className="secondary-actions"><button className="text-button" disabled={busy||stale||confirmation!==null} onClick={()=>setConfirmation('withdraw')}>{c.withdraw}</button></div>}
      {!preview&&confirmation&&app&&<section className="auth-stacked" aria-live="polite"><p className="notice">{confirmation==='submit'?c.confirmSubmit:c.confirmWithdraw}</p><button className="primary" disabled={busy||stale||(confirmation==='submit'&&!canSubmit)} onClick={()=>void run(()=>confirmation==='submit'?teacher.submit(app.version):teacher.withdraw(app.version))}>{c.confirm}</button><button className="secondary" onClick={()=>setConfirmation(null)}>{c.cancel}</button></section>}
      {!preview&&(stale||load==='ready'&&!editing)&&<button className="text-button" disabled={busy} onClick={reload}>{c.reload}</button>}
      {!preview&&<p className="auth-stage-caption">{c.staging}</p>}
    </div>
  </AuthShell>;
}
