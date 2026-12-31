'use client';
import { useCallback,useRef,useState,type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { courseDecisionReasons,type CourseDecision,type CourseDetail,type CourseReason } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { WebApiError } from '@/lib/api/web-api-client';
import { courseAdmin } from '../api/course-client';
import { CourseWorkspace } from '../components/CourseWorkspace';
import { CourseHistory,CourseOverview } from '../components/CourseOverview';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';

function ReviewForm({course,busy,onDecide}:{course:CourseDetail;busy:boolean;onDecide:(decision:CourseDecision,reason:string,code:string)=>Promise<void>}){
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const actions:CourseDecision[]=course.status==='SUBMITTED'?['APPROVED','CHANGES_REQUESTED','REJECTED']:course.status==='APPROVED'?['PUBLISHED']:[];
  const [decision,setDecision]=useState<CourseDecision|''>(''),[reason,setReason]=useState('');
  const labels={APPROVED:c.approve,CHANGES_REQUESTED:c.changes,REJECTED:c.reject,PUBLISHED:c.publish};
  const allowed:readonly string[]=decision?courseDecisionReasons[decision]:[];
  if(actions.length===0)return null;
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy||!decision||!actions.includes(decision)||!allowed.includes(reason))return;
    const form=e.currentTarget,code=String(new FormData(form).get('mfaCode')??'');
    if(!/^[0-9]{6}$/.test(code))return;
    // Reset the secret field immediately; never put the code in state or storage.
    form.reset();
    await onDecide(decision,reason,code);
  }
  return <section className="panel"><h2>{c.action}</h2><p>{c.decisionHint}</p>
    <form className="auth-form course-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label className="field">{c.action}<select required value={decision} onChange={e=>{const next=e.target.value as CourseDecision|'';setDecision(next);setReason(next&&courseDecisionReasons[next].length===1?courseDecisionReasons[next][0]:'');}}>
          <option value="">{c.choose}</option>{actions.map(action=><option key={action} value={action}>{labels[action]}</option>)}
        </select></label>
        <label className="field">{c.reason}<select required value={reason} disabled={!decision} onChange={e=>setReason(e.target.value)}>
          <option value="">{c.chooseReason}</option>{allowed.map(item=><option value={item} key={item}>{c[item as CourseReason]}</option>)}
        </select></label>
        <label className="field">{c.code}<input name="mfaCode" type="password" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required dir="ltr"/><small>{c.freshCode}</small></label>
        <button type="submit" className="primary" disabled={!decision||!allowed.includes(reason)}>{busy?t.busy:decision?labels[decision]:c.confirm}</button>
      </fieldset>
    </form>
  </section>;
}

export function AdminCourseDetailScreen({id}:{id:string}){
  const router=useRouter(),{locale,t}=usePreferences(),c=courseCopy[locale];
  const loader=useCallback(()=>courseAdmin.detail(id),[id]);
  const resource=useCourseResource('ADMIN',loader,id);
  const [busy,setBusy]=useState(false),[error,setError]=useState<unknown>(undefined),[success,setSuccess]=useState(false);
  const lock=useRef(false),course=resource.data;
  async function decide(decision:CourseDecision,reason:string,code:string){
    if(!course||lock.current)return;
    lock.current=true;setBusy(true);setError(undefined);setSuccess(false);
    try{resource.replace(await courseAdmin.decide(id,course.version,decision,reason,code));setSuccess(true);}
    catch(e){if(e instanceof WebApiError&&e.status===401)router.replace('/admin/sign-in');else setError(e);}
    finally{lock.current=false;setBusy(false);}
  }
  return <CourseWorkspace admin title={c.review}>
    {resource.loading&&<p className="panel" role="status">{t.checking}</p>}
    {resource.error!==undefined&&<p className="error" role="alert">{courseError(resource.error,c,t)}</p>}
    {error!==undefined&&<p className="error" role="alert">{courseError(error,c,t)}</p>}
    {success&&<p className="notice" role="status">{c.decided}</p>}
    {(resource.error!==undefined||error!==undefined)&&<button className="secondary" disabled={busy} onClick={()=>{setError(undefined);setSuccess(false);resource.reload();}}>{c.reload}</button>}
    {course&&<div className="course-detail-grid">
      <CourseOverview course={course}/>
      <aside className="course-side"><ReviewForm key={course.version} course={course} busy={busy} onDecide={decide}/><CourseHistory course={course}/></aside>
    </div>}
  </CourseWorkspace>;
}
