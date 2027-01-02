'use client';
import Link from 'next/link';
import Image from 'next/image';
import type { PreviewCourse,PreviewTeacher } from '@/features/public-marketplace/lib/design-preview-data';
import type { DiscoveryCourseCard,DiscoveryTeacherCard } from '@senfonline/api-client';
import { courseCopy,discoveryCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { CourseCover } from '@/features/public-marketplace/components/MarketplaceParts';
export function CourseCard({course}:{course:DiscoveryCourseCard|PreviewCourse}){
 const {locale}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
 const demo=process.env.NODE_ENV==='development'&&'referencePrice' in course?course:undefined;
 return <article className="market-course-card">
  <CourseCover categoryCode={course.categoryCode} categoryName={course.categoryName} subjectName={course.subjectName}/>
  <div className="market-course-content"><span className="market-eyebrow">{course.classType==='PRIVATE'?cc.private:cc.group}</span>
   <h2 dir="auto"><Link href={demo?'/design-preview/course-'+(course.classType==='PRIVATE'?'private':'group'):'/explore-courses/'+course.id}>{course.title}</Link></h2>
   <p><Link dir="auto" href={demo?'/design-preview/teacher-'+(course.classType==='PRIVATE'?'private':'group'):'/find-teachers/'+course.teacherId}>{course.teacherName}</Link> · {course.languages.join(' / ')}</p>
   <p>{demo?demo.referenceMeta:cc.capacity+': '+new Intl.NumberFormat(locale).format(course.capacity)}</p>
   <div className="market-card-bottom"><span>{demo?<><strong>{demo.referencePrice}</strong><small>{demo.referenceUnit}</small></>:locale==='en'?'Live class':cc.classType}</span><Link href={demo?'/design-preview/course-'+(course.classType==='PRIVATE'?'private':'group'):'/explore-courses/'+course.id}>{locale==='en'?'Details →':c.viewCourse}</Link></div>
  </div>
 </article>;
}
export function TeacherCard({teacher}:{teacher:DiscoveryTeacherCard|PreviewTeacher}){
 const {locale}=usePreferences(),c=discoveryCopy[locale];
 const demo=process.env.NODE_ENV==='development'&&'referencePrice' in teacher?teacher:undefined;
 const initials=teacher.displayName.trim().split(/\s+/).slice(0,2).map(v=>Array.from(v)[0]).join('');
 return <article className="market-teacher-card">
  <div className="market-teacher-card-top">{demo?<Image className="market-profile-avatar" src={demo.referencePortrait} width={77} height={77} alt=""/>:<div className="market-profile-avatar" aria-hidden="true">{initials}</div>}<div><h2 dir="auto"><Link href={demo?'/design-preview/teacher-'+(teacher.displayName==='Omar K.'?'private':'group'):'/find-teachers/'+teacher.id}>{teacher.displayName}</Link></h2><h3 dir="auto">{teacher.headline}</h3><p className="market-approved">✓ {locale==='en'?'Approved teacher':c.viewTeacher}</p></div></div>
  {demo&&<p className="market-teacher-bio">{demo.referenceBio}</p>}<div className="market-teacher-meta">{demo&&<p>{demo.referenceLanguages}</p>}{teacher.yearsExperience!==null&&<p>{c.experience}: {new Intl.NumberFormat(locale).format(teacher.yearsExperience)}</p>}{!demo&&<p>{c.courseCount}: {new Intl.NumberFormat(locale).format(teacher.courseCount)}</p>}</div>
  <div className="market-card-bottom"><span>{demo?<><strong>{demo.referencePrice}</strong><small>{demo.referenceUnit}</small></>:c.courseCount+': '+teacher.courseCount}</span><Link className="pub-button" href={demo?'/design-preview/teacher-'+(teacher.displayName==='Omar K.'?'private':'group'):'/find-teachers/'+teacher.id}>{locale==='en'?'View profile':c.viewTeacher}</Link></div>
 </article>;
}
