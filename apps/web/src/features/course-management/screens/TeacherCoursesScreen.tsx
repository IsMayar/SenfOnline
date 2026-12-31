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
import { CoursePagination } from '../components/CoursePagination';

export function TeacherCoursesScreen(){
  const {locale,t}=usePreferences(),c=courseCopy[locale];
  const [offset,setOffset]=useState(0);
  const loader=useCallback(()=>courses.list(offset),[offset]);
  const {data,error,loading,reload}=useCourseResource('TEACHER',loader,String(offset));
  return <CourseWorkspace title={c.title}>
    <div className="course-toolbar"><p>{c.subtitle}</p><div className="course-actions">
      <button className="secondary" onClick={reload} disabled={loading}>{c.reload}</button>
      {data&&<Link className="primary" href="/account/courses/new">{c.create}</Link>}
    </div></div>
    {loading&&<p role="status" className="panel">{t.checking}</p>}
    {error!==undefined&&<p role="alert" className="error">{courseError(error,c,t)}</p>}
    {data&&<>
      {data.items.length===0?<section className="panel course-empty"><h2>{c.noCourses}</h2><Link className="primary" href="/account/courses/new">{c.create}</Link></section>:
      <div className="course-cards">{data.items.map(course=><article className="panel course-card" key={course.id}>
        <CourseBadge status={course.status} c={c}/><h2 dir="auto">{course.title}</h2>
        <p>{course.classType==='PRIVATE'?c.private:c.group} · {c.capacity}: {course.capacity}</p>
        <small>{c.updated}: {new Date(course.updatedAt).toLocaleString(locale)}</small>
        <Link className="secondary" href={'/account/courses/'+course.id}>{c.open}</Link>
      </article>)}</div>}
      <CoursePagination offset={offset} nextOffset={data.nextOffset} onChange={setOffset}/>
    </>}
  </CourseWorkspace>;
}
