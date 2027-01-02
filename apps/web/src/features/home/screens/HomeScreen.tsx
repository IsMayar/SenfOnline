'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect,useState } from 'react';
import type { DiscoveryCourseCard } from '@senfonline/api-client';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { PublicSearch } from '@/features/public-information/components/PublicSearch';
import { MarketCta,MarketSteps,MarketplaceSection,SubjectIcon } from '@/features/public-marketplace/components/MarketplaceParts';
import { homeSteps,subjectStyles } from '@/features/public-marketplace/lib/marketplace-content';
import { discovery } from '@/features/discovery/api/discovery-client';
import { CourseCard } from '@/features/discovery/components/DiscoveryCards';
import { usePreferences } from '@/features/preferences/state/preferences-store';

export default function HomeScreen({teacherEnabled=false,discoveryEnabled=false,preview}: {teacherEnabled?:boolean;discoveryEnabled?:boolean;preview?:DiscoveryCourseCard[]}) {
 const router=useRouter(),{locale}=usePreferences();
 const [featured,setFeatured]=useState<DiscoveryCourseCard[]>([]);
 useEffect(()=>{let active=true;if(discoveryEnabled&&!preview)void discovery.courses(new URLSearchParams({locale,limit:'3'})).then(page=>{if(active)setFeatured(page.items);},()=>{});return()=>{active=false;};},[discoveryEnabled,locale,preview]);
 const visible=process.env.NODE_ENV==='development'&&preview?preview:featured;
 const browse=(q:string)=>router.push(discoveryEnabled?'/explore-courses'+(q?'?q='+encodeURIComponent(q):''):'/sign-in');
 return <PublicShell marketplace active="/">
  <section className="market-home-hero"><div className="pub-container market-home-hero-grid">
   <div className="market-home-copy"><span className="market-eyebrow">LIVE ONLINE LEARNING</span><h1>Your classroom.<br/><em>Anywhere.</em></h1><p>Learn directly from verified teachers. Find a subject you love, book a private lesson or join a live group course.</p>
    <PublicSearch placeholder="What would you like to learn?" onSearch={browse}/><div className="market-popular"><span>Popular:</span>{['English','Mathematics','Programming'].map(s=><button key={s} onClick={()=>browse(s)}>{s}</button>)}</div></div>
   <div className="market-hero-image"><Image src="/images/education/home-learner.webp" width={1600} height={1100} alt="Student attending an online class" priority/><div className="market-live-note"><span>LIVE</span><div><strong>Learn live, not alone</strong><p>Private and group classes</p></div></div></div>
  </div></section>
  <div className="pub-container market-trust">{['Verified teachers','Flexible schedules','Learn in any language','Eligible session replays'].map(item=><span key={item}><b>✓</b>{item}</span>)}</div>
  <MarketplaceSection title="Explore subjects" description="Find the right class for your interests and goals." href={discoveryEnabled?'/subject-categories':'/sign-in'} className="market-home-subjects"><div className="market-home-category-grid">{subjectStyles.slice(0,6).map(([code,,name,description])=><Link className="market-category-card" href={discoveryEnabled?'/explore-courses?category='+code:'/sign-in'} key={code}><SubjectIcon code={code} name={name}/><h3>{name}</h3><p>{description}</p></Link>)}</div></MarketplaceSection>
  <MarketplaceSection title="Find your next live class" description="Explore private lessons and group courses." href={discoveryEnabled?'/explore-courses':'/sign-in'} link="Explore all →" className="market-home-classes">{visible.length>0?<div className="market-course-grid">{visible.map(course=><CourseCard key={course.id} course={course}/>)}</div>:<div className="market-unavailable"><p>Sign in to discover available live classes.</p><Link className="pub-button" href={discoveryEnabled?'/explore-courses':'/sign-in'}>Explore courses</Link></div>}</MarketplaceSection>
  <MarketplaceSection title="How it works" description="Start learning in three simple steps."><MarketSteps items={homeSteps}/></MarketplaceSection>
  <MarketCta title="Share what you know. Teach online." description="Apply to become a verified SenfOnline teacher and reach students worldwide." href={teacherEnabled?'/become-a-teacher':'/sign-up'} label="Become a teacher →"/>
 </PublicShell>;
}
