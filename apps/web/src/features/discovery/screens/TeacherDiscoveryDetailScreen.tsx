'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';
import { CourseCard } from '../components/DiscoveryCards';

export function TeacherDiscoveryDetailScreen({id}:{id:string}){
  const {locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  const loader=useCallback(async()=>{
    const detail=await discovery.teacher(id,locale);
    const courses=await discovery.courses(new URLSearchParams({locale,teacherId:id,limit:'6'}));
    return {detail,courses};
  },[id,locale]);
  const {data,error,loading,reload}=useDiscoveryResource(loader,id+':'+locale);
  const teacher=data?.detail.teacher;
  return <DiscoveryWorkspace active="teachers" title={c.teacherProfile}>
    <Link href="/find-teachers">{'‹ '+c.teachers}</Link>
    {loading&&<p className="panel" role="status">{t.checking}</p>}
    {error!==undefined&&<div className="panel"><p className="error" role="alert">{discoveryError(error,c,t)}</p><button className="secondary" onClick={reload}>{t.retry}</button></div>}
    {data&&teacher&&<>
      <div className="panel discovery-profile">
        <div className="discovery-avatar" aria-hidden="true">{Array.from(teacher.displayName.trim())[0]}</div>
        <div><h2 className="discovery-title" dir="auto">{teacher.displayName}</h2><p dir="auto">{teacher.headline}</p>
          {teacher.yearsExperience!==null&&<p>{c.experience}: {new Intl.NumberFormat(locale).format(teacher.yearsExperience)}</p>}</div>
        <div className="discovery-bio"><h3>{c.about}</h3><p className="discovery-prose" dir="auto">{data.detail.biography}</p></div>
      </div>
      <div className="discovery-results"><h2>{c.courses}</h2><Link href={'/explore-courses?teacherId='+id}>{c.viewCourses}</Link></div>
      {data.courses.items.length?<div className="discovery-grid">{data.courses.items.map(course=><CourseCard key={course.id} course={course}/>)}</div>:<p className="panel">{cc.empty}</p>}
    </>}
  </DiscoveryWorkspace>;
}
