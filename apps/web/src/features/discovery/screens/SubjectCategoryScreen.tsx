'use client';
import { useCallback,useState } from 'react';
import Link from 'next/link';
import type { CatalogEntry,DiscoveryCourseCard,DiscoveryTeacherCard } from '@senfonline/api-client';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { PublicSearch } from '@/features/public-information/components/PublicSearch';
import { SubjectIcon } from '@/features/public-marketplace/components/MarketplaceParts';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';
import { CourseCard,TeacherCard } from '../components/DiscoveryCards';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryCopy } from '@senfonline/i18n';
import { discoveryError } from '../lib/discovery-errors';
type CategoryData={category:CatalogEntry;subjects:CatalogEntry[];courses:DiscoveryCourseCard[];teachers:DiscoveryTeacherCard[]};
export function SubjectCategoryScreen({code,preview}:{code:string;preview?:CategoryData}){
 const {locale,t}=usePreferences(),c=discoveryCopy[locale],[query,setQuery]=useState(''),[selected,setSelected]=useState('');
 const loader=useCallback(async()=>{
  const categories=await discovery.categories(locale),category=categories.find(x=>x.code===code);
  if(!category)throw new Error('Unknown category');
  const subjects=await discovery.subjects(code,locale);
  const params=new URLSearchParams({locale,category:code,limit:'6'});if(selected)params.set('subject',selected);
  const [courses,teachers]=await Promise.all([discovery.courses(params),discovery.teachers(params)]);
  return {category,subjects,courses:courses.items,teachers:teachers.items};
 },[code,locale,selected]);
 const {data,loading,error,reload}=useDiscoveryResource(loader,code+':'+locale+':'+selected,process.env.NODE_ENV==='development'?preview:undefined);
 const title=data?.category.name??c.categories;
 const visible=data?.subjects.filter(s=>s.name.toLowerCase().includes(query.toLowerCase()))??[];
 return <DiscoveryWorkspace active="categories" title={title} description="Learn with live private lessons and group courses." search={<PublicSearch placeholder="Search subjects or topics" onSearch={value=>setQuery(value)}/>}>
 {loading&&<p role="status">{t.checking}</p>}{error!==undefined&&<div className="pub-card"><p role="alert">{discoveryError(error,c,t)}</p><button className="pub-button" onClick={reload}>{t.retry}</button></div>}
 {data&&<><div className="market-results-header market-category-heading"><h2><SubjectIcon name={title} code={code}/> Browse {title.toLowerCase()}</h2><Link className="pub-button pub-outline" href={'/find-teachers?category='+code}>Find teachers</Link></div>
 <div className="market-language-grid">{visible.map(s=><button key={s.code} aria-pressed={selected===s.code} onClick={()=>setSelected(s.code)}>{s.name}<span>→</span></button>)}</div>
 <h2 className="market-category-heading">{data.subjects.find(s=>s.code===selected)?.name??title}</h2><p>Live classes and teachers for this subject.</p>
 <div className="market-language-results"><section><div className="market-results-header"><h2>Live classes</h2><Link href={'/explore-courses?category='+code+(selected?'&subject='+selected:'')}>See all courses →</Link></div>{data.courses.length?data.courses.map(course=><CourseCard course={course} key={course.id}/>):<p>{c.noResults}</p>}</section><section><div className="market-results-header"><h2>Teachers</h2><Link href={'/find-teachers?category='+code+(selected?'&subject='+selected:'')}>See all teachers →</Link></div>{data.teachers.length?data.teachers.map(teacher=><TeacherCard teacher={teacher} key={teacher.id}/>):<p>{c.noResults}</p>}</section></div></>}
 </DiscoveryWorkspace>;
}
