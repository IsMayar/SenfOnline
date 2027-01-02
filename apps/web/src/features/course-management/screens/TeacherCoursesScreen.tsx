'use client';
import { useCallback,useState } from 'react';
import Link from 'next/link';
import { courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { courses } from '../api/course-client';
import { useCourseResource } from '../hooks/use-course-resource';
import { courseError } from '../lib/course-errors';
import { CourseWorkspace } from '../components/CourseWorkspace';
import { CourseBadge } from '../components/CourseOverview';
import { StudentIcon } from '@/features/student-workspace/components/StudentShell';
import { CoursePagination } from '../components/CoursePagination';

export function TeacherCoursesScreen(){
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const [offset,setOffset]=useState(0);
  const loader=useCallback(()=>courses.list(offset),[offset]);
  const {data,error,loading,reload}=useCourseResource('TEACHER',loader,String(offset));
  return <CourseWorkspace title={c.title}>
    <div className="course-toolbar"><p>{c.subtitle}</p><div className="course-actions">
      <button className="secondary" onClick={reload} disabled={loading}>{c.reload}</button>
      {data&&<Link className="student-btn" href="/account/courses/new">{c.create}</Link>}
    </div></div>
    {loading&&<p role="status" className="panel">{t.checking}</p>}
    {error!==undefined&&<p role="alert" className="error">{courseError(error,c,t)}</p>}
    {data&&<>
      {data.items.length===0?<section className="student-card student-empty"><StudentIcon name="book"/><h2>{c.noCourses}</h2><Link className="student-btn" href="/account/courses/new">{c.create}</Link></section>:
      <div className="teacher-course-grid">{data.items.map(course=><article className="student-card student-class" key={course.id}><div className="student-banner"><StudentIcon name="book"/><small>{course.classType==='PRIVATE'?c.private:c.group}</small></div><div className="teacher-course-body">
        <h3 dir="auto">{course.title}</h3>
        <p>{course.classType==='PRIVATE'?c.private:c.group} · {c.capacity}: {course.capacity}</p>
        <small>{c.updated}: {new Date(course.updatedAt).toLocaleString(locale)}</small>
        <div><CourseBadge status={course.status} c={c}/><Link href={'/account/courses/'+course.id}>{c.open} →</Link></div></div>
      </article>)}</div>}
      <CoursePagination offset={offset} nextOffset={data.nextOffset} onChange={setOffset}/>
    </>}
  </CourseWorkspace>;
}
