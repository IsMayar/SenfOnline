'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TeacherReviewQueue,TeacherReviewStatus } from '@senfonline/api-client';
import { teacherAdminCopy, teacherCopy } from '@senfonline/i18n';
import { AdminShell, AdminHeading } from '@/features/admin-workspace/components/AdminShell';
import { AdminRecordTable } from '@/features/admin-workspace/components/AdminRecordTable';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { auth,WebApiError } from '@/lib/api/web-api-client';
import { errorMessage } from '@/lib/api/api-error-message';
import { adminTeacher } from '../api/teacher-administration-client';

export function AdminTeacherQueueScreen({coursesEnabled=false}:{coursesEnabled?:boolean}){
  const {locale,t}=usePreferences(),c=teacherAdminCopy[locale],teach=teacherCopy[locale],router=useRouter();
  const [filter,setFilter]=useState<TeacherReviewStatus>('SUBMITTED'),[offset,setOffset]=useState(0),[attempt,setAttempt]=useState(0);
  const [queue,setQueue]=useState<TeacherReviewQueue|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const [signingOut,setSigningOut]=useState(false);
  useEffect(()=>{
    let cancelled=false;
    async function load(){
      try{
        const user=await auth.getAccount();
        if(cancelled)return;
        if(!user.roles.includes('ADMIN')){setError(c.denied);setLoading(false);return;}
        const data=await adminTeacher.queue(filter,offset);
        if(!cancelled){setQueue(data);setLoading(false);}
      }catch(e){
        if(cancelled)return;
        if(e instanceof WebApiError&&e.status===401)router.replace('/admin/sign-in');
        else {setError(e instanceof WebApiError&&e.status===403?c.denied:errorMessage(e,t));setLoading(false);}
      }
    }
    void load();return()=>{cancelled=true;};
  },[filter,offset,attempt,router,c,t]);
  function change(status:TeacherReviewStatus,nextOffset:number){
    setQueue(null);setError('');setLoading(true);setFilter(status);setOffset(nextOffset);setAttempt(x=>x+1);
  }
  const labels={SUBMITTED:teach.submitted,APPROVED:teach.approved,REJECTED:teach.rejected};
  async function signOut(){
    setSigningOut(true);
    try{await auth.logout();router.replace('/admin/sign-in');}catch(e){setError(errorMessage(e,t));setSigningOut(false);}
  }
  return <AdminShell view="teacher-applications" coursesEnabled={coursesEnabled} onSignOut={()=>{if(!signingOut)void signOut();}}>
    <div className="teacher-content">
      <AdminHeading title={c.title} subtitle={c.subtitle}/>
      <p className="staging-note">{c.staging}</p>
      <section className="panel">
        <div className="admin-queue-heading"><h2>{c.queue}</h2><button className="secondary" onClick={()=>change(filter,offset)} disabled={loading}>{c.reload}</button></div>
        <div className="admin-filter" role="group" aria-label={c.status}>
          {(['SUBMITTED','APPROVED','REJECTED'] as const).map(status=><button key={status} type="button" aria-pressed={filter===status} onClick={()=>change(status,0)}>{labels[status]}</button>)}
        </div>
        {loading&&<p role="status">{t.checking}</p>}
        {error&&<p className="error" role="alert">{error}</p>}
        {!loading&&queue&&<>{queue.items.length===0?<p>{c.empty}</p>:<AdminRecordTable headers={[teach.headline,c.submittedAt,c.status]} action={c.open} rows={queue.items.map(item=>({id:item.id,title:item.headline,metadata:[new Date(item.submittedAt).toLocaleString(locale)],status:<span className={'teacher-status-badge status-'+item.status.toLowerCase()}>{labels[item.status]}</span>,href:'/admin/teacher-applications/'+encodeURIComponent(item.id)}))}/>}
        <div className="admin-pagination"><button className="secondary" disabled={offset===0} onClick={()=>change(filter,Math.max(0,offset-25))}>{c.previous}</button>
          <span>{c.page} {Math.floor(offset/25)+1}</span><button className="secondary" disabled={queue.nextOffset===null} onClick={()=>queue.nextOffset!==null&&change(filter,queue.nextOffset)}>{c.next}</button></div></>}
      </section>
    </div>
  </AdminShell>;
}
