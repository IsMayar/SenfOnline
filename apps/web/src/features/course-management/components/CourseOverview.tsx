'use client';
import { useEffect,useState } from 'react';
import { courses } from '../api/course-client';
import { courseCopy, type CourseCopy } from '@senfonline/i18n';
import type { CourseDetail,CourseStatus,CourseReason } from '@senfonline/api-client';
import { usePreferences } from '@/features/preferences/state/preferences-store';
export function CourseBadge({status,c}:{status:CourseStatus;c:CourseCopy}){
  return <span className={'teacher-status-badge status-'+status.toLowerCase()}>{c[status]}</span>;
}
export function CourseOverview({course}:{course:CourseDetail}){
  const {locale}=usePreferences(),c=courseCopy[locale];
  const key=locale+':'+course.categoryCode+':'+course.subjectCode;
  const [names,setNames]=useState<{key:string;category:string;subject:string}|null>(null);
  useEffect(()=>{
    let active=true;
    void Promise.allSettled([courses.categories(locale),courses.subjects(course.categoryCode,locale)]).then(([categories,subjects])=>{
      if(active)setNames({key,category:categories.status==='fulfilled'?categories.value.find(x=>x.code===course.categoryCode)?.name??course.categoryCode:course.categoryCode,
        subject:subjects.status==='fulfilled'?subjects.value.find(x=>x.code===course.subjectCode)?.name??course.subjectCode:course.subjectCode});
    });
    return()=>{active=false;};
  },[locale,key,course.categoryCode,course.subjectCode]);
  return <section className="panel">
    <h2>{c.details}</h2><CourseBadge status={course.status} c={c}/>
    <dl className="teacher-details course-data">
      <div><dt>{c.name}</dt><dd dir="auto">{course.title}</dd></div>
      <div><dt>{c.description}</dt><dd dir="auto">{course.description||'—'}</dd></div>
      <div><dt>{c.category}</dt><dd dir="auto">{names?.key===key?names.category:course.categoryCode}</dd></div>
      <div><dt>{c.subject}</dt><dd dir="auto">{names?.key===key?names.subject:course.subjectCode}</dd></div>
      <div><dt>{c.classType}</dt><dd>{course.classType==='PRIVATE'?c.private:c.group} · {course.capacity}</dd></div>
      <div><dt>{c.languages}</dt><dd className="teacher-tags">{course.languages.map(language=><span dir="auto" key={language}>{language}</span>)}</dd></div>
      <div><dt>{c.objectives}</dt><dd>{course.learningObjectives.length?<ol className="course-objectives">{course.learningObjectives.map((objective,index)=><li key={index} dir="auto">{objective}</li>)}</ol>:'—'}</dd></div>
      <div><dt>{c.updated}</dt><dd>{new Date(course.updatedAt).toLocaleString(locale)}</dd></div>
      {course.submittedAt&&<div><dt>{c.submittedAt}</dt><dd>{new Date(course.submittedAt).toLocaleString(locale)}</dd></div>}
      {course.publishedAt&&<div><dt>{c.publishedAt}</dt><dd>{new Date(course.publishedAt).toLocaleString(locale)}</dd></div>}
    </dl>
  </section>;
}
export function CourseHistory({course}:{course:CourseDetail}){
  const {locale}=usePreferences(),c=courseCopy[locale];
  return <section className="panel">
    <h2>{c.history}</h2>
    {course.reviewHistory.length===0?<p>{c.noHistory}</p>:<ol className="course-history">{course.reviewHistory.map(event=><li key={event.reviewedVersion}>
      <CourseBadge status={event.decision} c={c}/><p>{c[event.reasonCode as CourseReason]??event.reasonCode}</p>
      <small>{new Date(event.decidedAt).toLocaleString(locale)} · {c.version} {event.reviewedVersion}</small>
    </li>)}</ol>}
  </section>;
}
