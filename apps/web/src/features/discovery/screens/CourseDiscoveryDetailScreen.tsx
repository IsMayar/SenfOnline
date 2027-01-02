'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';

export function CourseDiscoveryDetailScreen({id}:{id:string}){
  const {locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  const loader=useCallback(()=>discovery.course(id,locale),[id,locale]);
  const {data,error,loading,reload}=useDiscoveryResource(loader,id+':'+locale);
  const course=data?.course;
  return <DiscoveryWorkspace active="courses" title={c.courseDetails}>
    <Link href="/explore-courses">{'‹ '+c.courses}</Link>
    {loading&&<p className="panel" role="status">{t.checking}</p>}
    {error!==undefined&&<div className="panel"><p role="alert" className="error">{discoveryError(error,c,t)}</p><button className="secondary" onClick={reload}>{t.retry}</button></div>}
    {data&&course&&<div className="discovery-detail">
      <section className="panel discovery-main-detail">
        <div className="discovery-tags"><span>{course.categoryName}</span><span>{course.subjectName}</span></div>
        <h2 className="discovery-title" dir="auto">{course.title}</h2>
        <h3>{cc.description}</h3><p dir="auto" className="discovery-prose">{data.description}</p>
        <h3>{c.goals}</h3><ul className="discovery-objectives">{data.learningObjectives.map((item,index)=><li key={index} dir="auto">{item}</li>)}</ul>
      </section>
      <aside className="panel discovery-side-detail">
        <h2>{c.details}</h2>
        <dl><dt>{cc.classType}</dt><dd>{course.classType==='PRIVATE'?cc.private:cc.group}</dd>
          <dt>{cc.capacity}</dt><dd>{new Intl.NumberFormat(locale).format(course.capacity)}</dd>
          <dt>{cc.languages}</dt><dd className="discovery-tags">{course.languages.map(l=><span key={l} dir="auto">{l}</span>)}</dd>
          <dt>{c.taughtBy}</dt><dd dir="auto">{course.teacherName}</dd></dl>
        <Link className="primary" href={'/find-teachers/'+course.teacherId}>{c.viewTeacher}</Link>
      </aside>
    </div>}
  </DiscoveryWorkspace>;
}
