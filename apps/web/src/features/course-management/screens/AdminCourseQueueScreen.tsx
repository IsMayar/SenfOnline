'use client';
import { useCallback,useState } from 'react';
import Link from 'next/link';
import type { CourseReviewStatus } from '@senfonline/api-client';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { courseAdmin } from '../api/course-client';
import { CourseWorkspace } from '../components/CourseWorkspace';
import { CourseBadge } from '../components/CourseOverview';
import { CoursePagination } from '../components/CoursePagination';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';
const filters:CourseReviewStatus[]=['SUBMITTED','CHANGES_REQUESTED','APPROVED','REJECTED','PUBLISHED'];
export function AdminCourseQueueScreen(){
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const [filter,setFilter]=useState<CourseReviewStatus>('SUBMITTED'),[offset,setOffset]=useState(0);
  const loader=useCallback(()=>courseAdmin.queue(filter,offset),[filter,offset]);
  const resource=useCourseResource('ADMIN',loader,filter+':'+offset);
  return <CourseWorkspace admin title={c.adminTitle}>
    <div className="course-toolbar"><p>{c.adminSubtitle}</p><button className="secondary" disabled={resource.loading} onClick={resource.reload}>{c.reload}</button></div>
    <section className="panel">
      <div className="admin-filter" role="group" aria-label={c.status}>
        {filters.map(status=><button type="button" key={status} aria-pressed={filter===status} onClick={()=>{setFilter(status);setOffset(0);}}>{c[status]}</button>)}
      </div>
      {resource.loading&&<p role="status">{t.checking}</p>}
      {resource.error!==undefined&&<p className="error" role="alert">{courseError(resource.error,c,t)}</p>}
      {resource.data&&<>
        {resource.data.items.length===0?<p>{c.empty}</p>:<ul className="admin-review-list course-review-list">{resource.data.items.map(course=><li key={course.id}>
          <div><strong dir="auto">{course.title}</strong><small>{c.submittedAt}: {new Date(course.submittedAt).toLocaleString(locale)}</small><CourseBadge status={course.status} c={c}/></div>
          <Link className="secondary" href={'/admin/courses/'+course.id}>{c.review}</Link>
        </li>)}</ul>}
        <CoursePagination offset={offset} nextOffset={resource.data.nextOffset} onChange={setOffset}/>
      </>}
    </section>
  </CourseWorkspace>;
}
