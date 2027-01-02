'use client';
import { useState } from 'react';
import { PublicSearch } from '@/features/public-information/components/PublicSearch';
import { subjectStyles } from '@/features/public-marketplace/lib/marketplace-content';
import { useRouter,useSearchParams } from 'next/navigation';
import { discoveryQuery,type DiscoveryPage,type DiscoveryCourseCard,type DiscoveryTeacherCard } from '@senfonline/api-client';
import { discoveryCopy,courseCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { WebApiError } from '@/lib/api/web-api-client';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';
import { DiscoveryFilters } from '../components/DiscoveryFilters';
import { CourseCard,TeacherCard } from '../components/DiscoveryCards';

async function loadDirectory(key:string){
  const [kind,canonical]=JSON.parse(key) as ['courses'|'teachers',string|null];
  if(canonical===null)throw new WebApiError(400);
  const p=new URLSearchParams(canonical.slice(1));
  return kind==='courses'?discovery.courses(p):discovery.teachers(p);
}
export function DiscoveryDirectoryScreen({kind,preview,initialFiltersOpen=false}:{initialFiltersOpen?:boolean;kind:'courses'|'teachers';preview?:DiscoveryPage<DiscoveryCourseCard|DiscoveryTeacherCard>}){
  const [filtersOpen,setFiltersOpen]=useState(initialFiltersOpen);
  const router=useRouter(),search=useSearchParams(),{locale,t}=usePreferences(),c=discoveryCopy[locale],cc=courseCopy[locale];
  const searchKey=search.toString();
  const path=preview?'/design-preview/'+(kind==='courses'?'explore-courses':'find-teachers'):kind==='courses'?'/explore-courses':'/find-teachers',params=new URLSearchParams(searchKey);
  params.set('locale',locale);
  // Reject malformed URL filters before requesting discovery data.
  const canonical=discoveryQuery(kind,params),key=JSON.stringify([kind,canonical]);
  const {data,error,loading,reload}=useDiscoveryResource<DiscoveryPage<DiscoveryCourseCard|DiscoveryTeacherCard>>(loadDirectory,key,process.env.NODE_ENV==='development'?preview:undefined);
  const effective=canonical?new URLSearchParams(canonical.slice(1)):params;
  const offset=Number(effective.get('offset')??'0'),limit=Number(effective.get('limit')??'25');
  function navigate(next:URLSearchParams){
    next.delete('locale');const query=next.toString();router.push(path+(query?'?'+query:''));
  }
  function paginate(nextOffset:number){const next=new URLSearchParams(effective);next.set('offset',String(nextOffset));navigate(next);}
  function searchFor(q:string){const next=new URLSearchParams(effective);next.delete('offset');if(q)next.set('q',q);else next.delete('q');navigate(next);}
  function categoryFor(code:string){const next=new URLSearchParams(effective);next.delete('offset');next.delete('subject');if(code)next.set('category',code);else next.delete('category');navigate(next);}
  const all=kind==='courses'?'All live classes':'All teachers';
  return <DiscoveryWorkspace active={kind} title={locale==='en'?(kind==='courses'?'Explore live courses':'Find your teacher'):c[kind]} description={locale==='en'?(kind==='courses'?'Find the right teacher, subject and class for your goals.':'Discover approved teachers, compare their expertise and find a class that fits your goals.'):(kind==='courses'?c.courseIntro:c.teacherIntro)} search={<PublicSearch key={effective.get('q')??''} initial={effective.get('q')??''} placeholder={kind==='courses'?'Search subjects, courses or teachers':'Search teacher name or subject'} onSearch={searchFor}/>}>
    <nav className="market-chips" aria-label={cc.category}><button aria-pressed={!effective.get('category')} onClick={()=>categoryFor('')}>{kind==='courses'?'All classes':'All teachers'}</button>{subjectStyles.slice(0,6).map(([code,,name])=><button key={code} aria-pressed={effective.get('category')===code} onClick={()=>categoryFor(code)}>{name}</button>)}</nav>
    <div className="market-mobile-filter"><button className="pub-button pub-outline" onClick={()=>setFiltersOpen(true)}>☷ {c.filters}</button>{kind==='courses'&&<select aria-label={c.sort} value={effective.get('sort')??'newest'} onChange={e=>{const next=new URLSearchParams(effective);next.set('sort',e.target.value);next.delete('offset');navigate(next);}}><option value="newest">{c.newest}</option><option value="title">{c.alphabetical}</option></select>}</div>
    <div className="market-directory-grid">
    <aside className={'market-filter-panel'+(filtersOpen?' market-filter-open':'')}><button className="market-close-filter" onClick={()=>setFiltersOpen(false)}>Close</button>
      <DiscoveryFilters key={key} kind={kind} params={effective} preview={Boolean(preview)} onApply={next=>{setFiltersOpen(false);navigate(next);}} onClear={()=>{setFiltersOpen(false);router.push(path);}}/>
    </aside>
    <section className="market-results">
    <div className="market-results-header"><div><h2>{locale==='en'?all:c.results}</h2>{data&&<p>{new Intl.NumberFormat(locale).format(data.items.length)} {c.results.toLowerCase()}</p>}</div>{kind==='courses'&&<label className="market-sort">{c.sort}<select value={effective.get('sort')??'newest'} onChange={e=>{const next=new URLSearchParams(effective);next.set('sort',e.target.value);next.delete('offset');navigate(next);}}><option value="newest">{c.newest}</option><option value="title">{c.alphabetical}</option></select></label>}</div>
    {loading&&<p role="status">{t.checking}</p>}
    {error!==undefined&&<div className="pub-card" role="alert"><p className="error">{discoveryError(error,c,t)}</p><button className="pub-button pub-outline" onClick={reload}>{t.retry}</button></div>}
    {data&&<>{!data.items.length?<section className="market-unavailable"><h2>{c.noResults}</h2><button className="pub-button pub-outline" onClick={()=>router.push(path)}>{c.clear}</button></section>:<div className={kind==='courses'?'market-course-grid':'market-teacher-grid'}>{data.items.map(item=>'teacherName' in item?<CourseCard key={item.id} course={item}/>:<TeacherCard key={item.id} teacher={item}/>)}</div>}
    <nav className="discovery-pagination" aria-label={cc.page}><button className="pub-button pub-outline" disabled={offset===0} onClick={()=>paginate(Math.max(0,offset-limit))}>{cc.previous}</button><button className="pub-button pub-outline" disabled={data.nextOffset===null||data.nextOffset<=offset} onClick={()=>{if(data.nextOffset!==null)paginate(data.nextOffset);}}>{cc.next}</button></nav></>}
    </section></div>
  </DiscoveryWorkspace>;
}
