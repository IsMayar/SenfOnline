'use client';
import { useCallback,useRef,useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CourseDetail,CourseDraft } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { WebApiError } from '@/lib/api/web-api-client';
import { courses } from '../api/course-client';
import { CourseWorkspace } from '../components/CourseWorkspace';
import { CourseDraftForm } from '../components/CourseDraftForm';
import { CourseBadge,CourseHistory,CourseOverview } from '../components/CourseOverview';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';
import { isCourseEditable } from '@senfonline/api-client';

export function TeacherCourseEditorScreen({id}:{id?:string}){
  const router=useRouter(),{locale,t}=usePreferences(),c=courseCopy[locale];
  // The list endpoint validates teacher activation before revealing a blank editor.
  const loader=useCallback(async():Promise<CourseDetail|null>=>id?courses.detail(id):(await courses.list(0),null),[id]);
  const resource=useCourseResource('TEACHER',loader,id??'new');
  const course=resource.data;
  const [error,setError]=useState<unknown>(undefined),[message,setMessage]=useState<'saved'|'sent'|null>(null),[busy,setBusy]=useState(false);
  const lock=useRef(false);
  async function run(task:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError(undefined);setMessage(null);
    try{await task();}catch(e){if(e instanceof WebApiError&&e.status===401)router.replace('/sign-in');else setError(e);}
    finally{lock.current=false;setBusy(false);}
  }
  async function save(draft:CourseDraft){await run(async()=>{
    const saved=course?await courses.update(course.id,course.version,draft):await courses.create(draft);
    if(!course){resource.replace(saved);router.replace('/account/courses/'+saved.id);return;}
    resource.replace(saved);setMessage('saved');
  });}
  return <CourseWorkspace view={id?'course-detail':'course-setup'} title={id?c.details:c.create}>
    {resource.loading&&<p className="panel" role="status">{t.checking}</p>}
    {resource.error!==undefined&&<p className="error" role="alert">{courseError(resource.error,c,t)}</p>}
    {error!==undefined&&<p className="error" role="alert">{courseError(error,c,t)}</p>}
    {message&&<p className="notice" role="status">{c[message]}</p>}
    {(resource.error!==undefined||(error instanceof WebApiError&&error.status===409))&&<button className="secondary" disabled={busy} onClick={()=>{setError(undefined);setMessage(null);resource.reload();}}>{c.reload}</button>}
    {course&&<div className="course-toolbar"><h2 className="course-edit-title" dir="auto">{course.title}</h2><CourseBadge status={course.status} c={c}/></div>}
    {course!==undefined&&<div className="course-detail-grid">
      {!course||isCourseEditable(course.status)?<CourseDraftForm key={course?.version??'new'} course={course??undefined} busy={busy} onSave={save}
        onSubmit={course?()=>run(async()=>{resource.replace(await courses.submit(course.id,course.version));setMessage('sent');}):undefined}
        onDiscard={course?.status==='DRAFT'?()=>run(async()=>{await courses.discard(course.id,course.version);router.replace('/account/courses');}):undefined}/>:
        <div><p className="notice">{c.immutable}</p><CourseOverview course={course}/></div>}
      {course&&<aside><CourseHistory course={course}/></aside>}
    </div>}
  </CourseWorkspace>;
}
