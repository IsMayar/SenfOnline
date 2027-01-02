'use client';
import type { DiscoveryCourseCard,DiscoveryTeacherDetail,DiscoveryPage } from '@senfonline/api-client';
import { useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { PreviewTeacher } from '@/features/public-marketplace/lib/design-preview-data';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { Breadcrumb } from '@/features/public-information/components/PublicComponents';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { CourseCard } from '../components/DiscoveryCards';
export function TeacherDiscoveryDetailScreen({id,preview}:{id:string;preview?:{detail:DiscoveryTeacherDetail;courses:DiscoveryPage<DiscoveryCourseCard>}}){
 const {locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
 const loader=useCallback(async()=>({detail:await discovery.teacher(id,locale),courses:await discovery.courses(new URLSearchParams({locale,teacherId:id,limit:'6'}))}),[id,locale]);
 const {data,error,loading,reload}=useDiscoveryResource(loader,id+':'+locale,process.env.NODE_ENV==='development'?preview:undefined),teacher=data?.detail.teacher;
 const demo=process.env.NODE_ENV==='development'&&preview&&teacher&&'referencePortrait' in teacher?teacher as PreviewTeacher:undefined;
 const classes=data?.courses.items??[],languages=[...new Set(classes.flatMap(x=>x.languages))],subjects=[...new Set(classes.map(x=>x.subjectName))];
 return <PublicShell marketplace active="/find-teachers">
 {loading&&<div className="pub-container market-loading" role="status">{t.checking}</div>}
 {error!==undefined&&<div className="pub-container market-loading"><p role="alert">{discoveryError(error,c,t)}</p><button className="pub-button pub-outline" onClick={reload}>{t.retry}</button></div>}
 {data&&teacher&&<>
 <section className="market-detail-hero market-profile-hero"><div className="pub-container"><Breadcrumb trail={[{label:c.teachers,href:'/find-teachers'},{label:teacher.displayName}]}/><div className="market-detail-title"><div className="market-profile-header">{demo?<Image className="market-profile-avatar" src={demo.referencePortrait} width={145} height={145} alt=""/>:<div className="market-profile-avatar">{teacher.displayName.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')}</div>}<div><h1 dir="auto">{teacher.displayName}</h1><h3 dir="auto">{teacher.headline}</h3><p>✓ Approved teacher</p>{teacher.yearsExperience!==null&&<p>{teacher.yearsExperience} years experience</p>}</div></div><span className="market-eyebrow">{classes.some(x=>x.classType==='PRIVATE')?'LIVE PRIVATE LESSONS':classes.length?'LIVE GROUP COURSES':''}</span></div></div></section>
 <div className="pub-container market-detail-grid"><article className="market-detail-main"><nav className="market-detail-tabs"><a href="#about">About</a><a href="#background">Background</a><a href="#classes">Classes</a><a href="#availability">Availability</a></nav>
 <section id="about"><h2>{c.about}</h2><p dir="auto">{data.detail.biography}</p></section>
 <section id="background"><h2>Teaching background</h2><div className="market-detail-card">{demo&&<><p>Teacher-provided qualifications</p><h3>Bachelor’s degree in {teacher.displayName==='Omar K.'?'Mathematics':'English Education'}</h3><hr/></>}<p>Teaching experience</p><h3>{teacher.yearsExperience===null?'Not specified':teacher.yearsExperience+' years'}</h3></div></section>
 <section><h2>Subjects & teaching languages</h2><p>Subjects</p><div className="market-tags">{subjects.map(s=><span key={s}>{s}</span>)}</div><p>Teaching languages</p><div className="market-tags">{languages.map(s=><span key={s}>{s}</span>)}</div></section>
 <section id="classes"><h2>Available classes</h2>{classes.length?<div className="market-profile-classes">{classes.map(course=><CourseCard key={course.id} course={course}/>)}</div>:<p>{cc.empty}</p>}</section></article>
 <aside className="market-booking" id="availability">{demo?<><h2>{teacher.displayName==='Omar K.'?'Book a private lesson':'Upcoming group course'}</h2><strong className="market-booking-price">{demo.referencePrice}</strong><p>{demo.referenceUnit}</p><hr/>{teacher.displayName==='Omar K.'?<><h3>Choose date</h3><select aria-label="Choose date"><option>Monday, January 4, 2027</option></select><p>Available times · Kabul (UTC+4:30)</p><div className="market-booking-times">{['10:00 AM','2:00 PM','4:00 PM','7:00 PM'].map(t=><button key={t} className="pub-button pub-outline" disabled>{t}</button>)}</div></>:<><h3>English for Beginners</h3><p>Starts January 4, 2027</p><p>Mon & Wed · 6:00 PM Kabul time</p></>}<button className="pub-button" disabled>Continue to booking</button><small>Design preview only · sample schedule and price</small></>:<><h2>{classes.some(x=>x.classType==='PRIVATE')?'Private lessons':'Live classes'}</h2><p>Pricing and booking are not available yet.</p><hr/><h3>Available classes</h3><p>Discover this teacher’s published live classes.</p><Link className="pub-button" href={'/explore-courses?teacherId='+id}>{c.viewCourses}</Link></>}</aside></div>
 </>}
 </PublicShell>;
}
