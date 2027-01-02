'use client';
import Link from 'next/link';
import type { DiscoveryCourseCard,DiscoveryTeacherCard } from '@senfonline/api-client';
import { courseCopy,discoveryCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';

export function CourseCard({course}:{course:DiscoveryCourseCard}){
  const {locale}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  return <article className="panel discovery-card">
    <div className="discovery-card-top"><span className="discovery-pill">{course.categoryName}</span><span className="discovery-meta">{course.classType==='PRIVATE'?cc.private:cc.group}</span></div>
    <h2 dir="auto"><Link href={'/explore-courses/'+course.id}>{course.title}</Link></h2>
    <p>{course.subjectName}</p>
    <p>{c.taughtBy}: <Link dir="auto" href={'/find-teachers/'+course.teacherId}>{course.teacherName}</Link></p>
    <div className="discovery-tags">{course.languages.map(language=><span dir="auto" key={language}>{language}</span>)}</div>
    <p className="discovery-meta">{cc.capacity}: {new Intl.NumberFormat(locale).format(course.capacity)}</p>
    <Link className="primary" href={'/explore-courses/'+course.id}>{c.viewCourse}</Link>
  </article>;
}
export function TeacherCard({teacher}:{teacher:DiscoveryTeacherCard}){
  const {locale}=usePreferences(),c=discoveryCopy[locale];
  const initials=teacher.displayName.trim().split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]).join('');
  return <article className="panel discovery-card">
    <div className="discovery-avatar" aria-hidden="true">{initials}</div>
    <h2 dir="auto"><Link href={'/find-teachers/'+teacher.id}>{teacher.displayName}</Link></h2>
    <p dir="auto">{teacher.headline}</p>
    <div className="discovery-meta">{teacher.yearsExperience!==null&&<p>{c.experience}: {new Intl.NumberFormat(locale).format(teacher.yearsExperience)}</p>}
      <p>{c.courseCount}: {new Intl.NumberFormat(locale).format(teacher.courseCount)}</p></div>
    <Link className="primary" href={'/find-teachers/'+teacher.id}>{c.viewTeacher}</Link>
  </article>;
}
