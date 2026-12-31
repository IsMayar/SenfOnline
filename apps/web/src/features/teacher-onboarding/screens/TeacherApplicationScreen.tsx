'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { TeacherApplication, TeacherDraft, TeacherProfile } from '@senfonline/api-client';
import { teacherCopy, type TeacherCopy } from '@senfonline/i18n';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { auth, WebApiError } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';
import { teacher } from '../api/teacher-application-client';
import { isTeacherApplicationComplete, parseTeacherApplicationDraft, toTeacherApplicationFields, type TeacherApplicationFields } from '@senfonline/api-client';

type LoadState = 'loading'|'missing'|'ready'|'denied'|'failed';
type Action = 'submit'|'withdraw';

function Details({value,c}: {value:TeacherDraft;c:TeacherCopy}) {
  return <dl className="teacher-details">
    <div><dt>{c.headline}</dt><dd>{value.headline||c.empty}</dd></div>
    <div><dt>{c.biography}</dt><dd>{value.biography||c.empty}</dd></div>
    <div><dt>{c.qualifications}</dt><dd>{value.qualificationsSummary||c.empty}</dd></div>
    <div><dt>{c.experience}</dt><dd>{value.yearsExperience??c.empty}</dd></div>
    <div><dt>{c.subjects}</dt><dd className="teacher-tags">{value.subjects.length?value.subjects.map(x=><span key={x}>{x}</span>):c.empty}</dd></div>
    <div><dt>{c.languages}</dt><dd className="teacher-tags">{value.languages.length?value.languages.map(x=><span key={x}>{x}</span>):c.empty}</dd></div>
  </dl>;
}

export function TeacherApplicationScreen() {
  const {locale,t}=usePreferences(),c=teacherCopy[locale],router=useRouter();
  const [load,setLoad]=useState<LoadState>('loading'),[attempt,setAttempt]=useState(0);
  const [eligible,setEligible]=useState(false),[app,setApp]=useState<TeacherApplication|null>(null);
  const [profile,setProfile]=useState<TeacherProfile|null>(null),[fields,setFields]=useState<TeacherApplicationFields|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [confirmation,setConfirmation]=useState<Action|null>(null),[stale,setStale]=useState(false);
  const inFlight=useRef(false);
  const dirty=!!(app&&fields&&JSON.stringify(fields)!==JSON.stringify(toTeacherApplicationFields(app)));
  useEffect(()=>{
    let cancelled=false;
    async function fetchApplication(){
      try {
        const account=await auth.getAccount();
        if(cancelled)return;
        setEligible(account.eligibilityState==='ELIGIBLE');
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
  },[attempt,router]);
  async function run(task:()=>Promise<TeacherApplication>,success=''){
    if(inFlight.current||stale)return;
    inFlight.current=true;setBusy(true);setError('');setMessage('');setConfirmation(null);
    try{
      const result=await task();setApp(result);setFields(toTeacherApplicationFields(result));setLoad('ready');setMessage(success);
    }catch(e){
      if(e instanceof WebApiError&&e.status===401){setApp(null);setFields(null);setProfile(null);setLoad('denied');router.replace('/sign-in');}
      else{
        setError(e instanceof WebApiError&&e.status===403?c.unavailable:errorMessage(e,t));
        // Don't replay a stale or ambiguous mutation; reload current authoritative state.
        setStale(true);
      }
    }finally{inFlight.current=false;setBusy(false);}
  }
  function reload(){
    if(busy||(dirty&&!window.confirm(c.reloadConfirm)))return;
    setStale(false);setLoad('loading');setApp(null);setFields(null);setProfile(null);setMessage('');setError('');setConfirmation(null);setAttempt(x=>x+1);
  }
  function update(key:keyof TeacherApplicationFields,value:string){setFields(old=>old?{...old,[key]:value}:old);setConfirmation(null);setMessage('');}
  function save(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!app||!fields||busy)return;
    const draft=parseTeacherApplicationDraft(fields);if(!draft){setError(c.invalid);return;}
    void run(()=>teacher.save(draft,app.version),c.saved);
  }
  const statusLabel=app?{DRAFT:c.draft,SUBMITTED:c.submitted,APPROVED:c.approved,REJECTED:c.rejected,WITHDRAWN:c.withdrawn}[app.status]:'';
  const reasons:Record<string,string>={QUALIFICATIONS_ACCEPTED:c.accepted,QUALIFICATIONS_INSUFFICIENT:c.insufficient,INELIGIBLE:c.ineligible,INFORMATION_INCOMPLETE:c.incomplete};
  const reason=app?.decisionCode?reasons[app.decisionCode]:undefined;
  const canSubmit=!!(app&&app.status==='DRAFT'&&eligible&&!dirty&&isTeacherApplicationComplete(app)&&!busy&&!stale);
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><Link className="secondary" href="/account">{t.account}</Link></header>
    <div className="teacher-content">
      <header className="teacher-heading"><h1>{c.title}</h1><p>{c.subtitle}</p></header>
      <p className="staging-note">{c.staging}</p>
      {error&&<p className="error" role="alert">{error}</p>}
      {message&&<p className="notice" role="status">{message}</p>}
      {load==='loading'&&<div className="panel" role="status">{t.checking}</div>}
      {load==='failed'&&<section className="panel"><p role="alert">{t.unavailable}</p><button className="secondary" onClick={reload}>{t.retry}</button></section>}
      {load==='denied'&&<section className="panel"><p>{c.unavailable}</p><button className="secondary" onClick={reload}>{t.retry}</button></section>}
      {load==='missing'&&<section className="panel"><h2>{c.missing}</h2><p>{c.steps}</p>
        {eligible?<button className="primary" disabled={busy||stale} onClick={()=>void run(teacher.create)}>{busy?t.busy:c.create}</button>:<p className="notice">{c.eligible}</p>}
        {stale&&<button className="secondary" onClick={reload}>{c.reload}</button>}
      </section>}
      {load==='ready'&&app&&<>
        <section className="teacher-status panel">
          <div><span className={'teacher-status-badge status-'+app.status.toLowerCase()}>{statusLabel}</span>
            <h2>{c.details}</h2>
            {app.status==='SUBMITTED'&&<p>{c.pending}</p>}
            {app.status==='APPROVED'&&<p>{profile?c.private:c.approval}</p>}
            {app.status==='REJECTED'&&<p>{c.rejection}</p>}
            {app.status==='WITHDRAWN'&&<p>{c.withdrawal}</p>}
            {reason&&<p><strong>{c.reason}:</strong> {reason}</p>}
          </div>
          <button className="secondary" disabled={busy} onClick={reload}>{c.reload}</button>
        </section>
        <div className="teacher-grid">
          <section className="panel teacher-main">
            {app.status==='DRAFT'&&fields&&eligible?<form className="auth-form teacher-form" onSubmit={save}>
              <fieldset disabled={busy||stale||confirmation!==null}>
                <label className="field">{c.headline}<input maxLength={160} value={fields.headline} onChange={e=>update('headline',e.target.value)}/></label>
                <label className="field">{c.biography}<textarea rows={5} maxLength={2000} value={fields.biography} onChange={e=>update('biography',e.target.value)}/></label>
                <label className="field">{c.qualifications}<textarea rows={4} maxLength={2000} value={fields.qualificationsSummary} onChange={e=>update('qualificationsSummary',e.target.value)}/></label>
                <label className="field">{c.experience}<input inputMode="numeric" type="number" min={0} max={80} step={1} value={fields.experience} onChange={e=>update('experience',e.target.value)}/></label>
                <label className="field">{c.subjects}<textarea dir="auto" rows={3} maxLength={2420} value={fields.subjects} onChange={e=>update('subjects',e.target.value)}/><small>{c.labelHint}</small></label>
                <label className="field">{c.languages}<textarea dir="auto" rows={3} maxLength={2420} value={fields.languages} onChange={e=>update('languages',e.target.value)}/><small>{c.labelHint}</small></label>
                {dirty&&<p className="notice" role="status">{c.unsaved}</p>}
                <button className="secondary" type="submit" disabled={!dirty||busy||stale}>{busy?t.busy:c.save}</button>
              </fieldset>
            </form>:<Details value={app} c={c}/>}
            {app.status==='DRAFT'&&!eligible&&<p className="notice">{c.eligible}</p>}
            {(app.status==='DRAFT'||app.status==='SUBMITTED')&&<div className="teacher-actions">
              {app.status==='DRAFT'&&<><button className="primary" disabled={!canSubmit||confirmation!==null} onClick={()=>setConfirmation('submit')}>{c.submit}</button>
                {!canSubmit&&!busy&&<small>{c.complete}</small>}</>}
              <button className="teacher-danger" disabled={busy||stale||confirmation!==null} onClick={()=>setConfirmation('withdraw')}>{c.withdraw}</button>
            </div>}
            {confirmation&&<section className="teacher-confirm" aria-live="polite" aria-label={c.confirm}>
              <p>{confirmation==='submit'?c.confirmSubmit:c.confirmWithdraw}</p>
              <div><button className="secondary" onClick={()=>setConfirmation(null)}>{c.cancel}</button>
                <button className="primary" onClick={()=>void run(()=>confirmation==='submit'?teacher.submit(app.version):teacher.withdraw(app.version))}>{c.confirm}</button></div>
            </section>}
          </section>
          <aside className="panel teacher-aside"><h2>{c.privateProfile}</h2><p>{c.private}</p>
            {profile&&profile.status==='ACTIVE'&&profile.stagingOnly&&!profile.publicVisible?
              <><div className="teacher-profile-name">{profile.displayName}</div><Details value={profile} c={c}/></>:
              <p>{c.profilePending}</p>}
          </aside>
        </div>
      </>}
    </div>
  </main>;
}
