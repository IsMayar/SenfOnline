'use client';
import type { DiscoveryCourseDetail } from '@senfonline/api-client';
import { useCallback } from 'react';
import Link from 'next/link';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { Breadcrumb } from '@/features/public-information/components/PublicComponents';
import { CourseCover } from '@/features/public-marketplace/components/MarketplaceParts';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
export function CourseDiscoveryDetailScreen({id,preview}:{id:string;preview?:DiscoveryCourseDetail}){
 const {locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
 const loader=useCallback(()=>discovery.course(id,locale),[id,locale]);
 const {data,error,loading,reload}=useDiscoveryResource(loader,id+':'+locale,process.env.NODE_ENV==='development'?preview:undefined),course=data?.course;
 const privateClass=course?.classType==='PRIVATE';
 const demo=process.env.NODE_ENV==='development'&&Boolean(preview);
 return <PublicShell marketplace active="/explore-courses">
 {loading&&<div className="pub-container market-loading" role="status">{t.checking}</div>}
 {error!==undefined&&<div className="pub-container market-loading"><p role="alert">{discoveryError(error,c,t)}</p><button className="pub-button pub-outline" onClick={reload}>{t.retry}</button></div>}
 {data&&course&&<>
 <section className="market-detail-hero"><div className="pub-container"><Breadcrumb trail={[{label:c.courses,href:'/explore-courses'},{label:course.categoryName}]}/><div className="market-detail-title"><span className="market-tag">{privateClass?cc.private:cc.group}</span><h1 dir="auto">{course.title}</h1><p dir="auto">{demo?(privateClass?'Build your confidence with a teacher who adapts each lesson to your goals.':'Build confidence in everyday English through interactive, teacher-led live classes.'):data.description}</p><Link href={'/find-teachers/'+course.teacherId}>{course.teacherName} · {course.languages.join(' / ')}</Link></div></div></section>
 <div className="pub-container market-detail-grid">
 <article className="market-detail-main"><nav className="market-detail-tabs"><a href="#overview">Overview</a><a href="#learning-plan">Learning plan</a><a href="#schedule">{privateClass?'Availability':'Schedule'}</a><a href="#teacher">Teacher</a></nav>
 <dl id="overview" className="market-facts"><div><dt>Format</dt><dd>{privateClass?cc.private:cc.group}</dd></div><div><dt>{demo?'Level':cc.capacity}</dt><dd>{demo?(privateClass?'All levels':'Beginner'):course.capacity}</dd></div><div><dt>{cc.languages}</dt><dd>{course.languages.join(' / ')}</dd></div>{demo&&<div><dt>Duration</dt><dd>{privateClass?'60 minutes / lesson':'24 live sessions'}</dd></div>}<div><dt>Classroom</dt><dd>Online</dd></div><div><dt>Recordings</dt><dd>Subject to consent & sharing</dd></div></dl>
 <section><h2>{privateClass?'About this lesson':'About this course'}</h2><p dir="auto">{data.description}</p></section>
 <section id="learning-plan"><h2>What you will learn</h2><ul className="market-objectives">{data.learningObjectives.map((item,i)=><li key={i} dir="auto"><span>✓</span>{item}</li>)}</ul></section>
 <section id="schedule"><h2>{privateClass?'Lesson structure':'Course schedule'}</h2><div className="market-detail-card">{demo?<><h3>{privateClass?'Choose an available 60-minute session':'January 4 – March 24, 2027'}</h3><p>{privateClass?'Your teacher will review your learning goals and guide you through practice exercises.':'Mondays & Wednesdays'}</p>{!privateClass&&<p>6:00 – 7:00 PM · Kabul time (UTC+4:30)</p>}</>:<p>Class schedules and booking availability are not yet available.</p>}</div></section>
 <section id="teacher"><h2>Meet your teacher</h2><div className="market-detail-card market-instructor"><div className="market-profile-avatar">{course.teacherName.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</div><div><h3>{course.teacherName}</h3><p>✓ Approved teacher</p><p>{course.languages.join(' / ')}</p></div><Link href={'/find-teachers/'+course.teacherId}>View teacher profile →</Link></div></section>
 <div className="pub-notice"><strong>Live session recordings</strong><p>Eligible session recordings may be shared with enrolled students with consent.</p></div>
 </article>
 <aside className="market-booking market-course-booking"><CourseCover categoryCode={course.categoryCode} categoryName={course.categoryName} subjectName={course.subjectName}/>{demo?<><strong className="market-booking-price">{privateClass?'$15':'1,000 AFN'}</strong><p>{privateClass?'Per 60-minute lesson':'Total for the complete course'}</p><hr/>{privateClass?<><h3>Choose an available date</h3><select aria-label="Available date"><option>Monday, January 4, 2027</option></select><p>Available times · Kabul (UTC+4:30)</p><div className="market-booking-times">{['10:00 AM','2:00 PM','4:00 PM','7:00 PM'].map(t=><button key={t} className="pub-button pub-outline" disabled>{t}</button>)}</div></>:<><h3>Upcoming group</h3><p>Starts January 4, 2027</p><p>Mon & Wed · 6:00 PM Kabul time</p><p>24 sessions · 60 min each</p></>}<button className="pub-button" disabled>{privateClass?'Continue to booking':'Enroll in course'}</button><small>Design preview only · sample schedule and price</small></>:<><h2>{privateClass?'Private lesson':'Live group course'}</h2><p>Pricing and booking are not available yet.</p><hr/><h3>{privateClass?'Availability':'Upcoming group'}</h3><p>Schedule details will be available before enrollment opens.</p><Link className="pub-button" href={'/find-teachers/'+course.teacherId}>{c.viewTeacher}</Link></>}</aside>
 </div>
 </>}
 </PublicShell>;
}
