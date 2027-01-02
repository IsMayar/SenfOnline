'use client';
import type { CatalogEntry } from '@senfonline/api-client';
import { useCallback,useState } from 'react';
import Link from 'next/link';
import { discoveryCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { PublicSearch } from '@/features/public-information/components/PublicSearch';
import { SubjectIcon } from '@/features/public-marketplace/components/MarketplaceParts';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';
export function SubjectCategoriesScreen({preview}:{preview?: (CatalogEntry & {subjects:CatalogEntry[]})[]}={}){
 const {locale,t}=usePreferences(),c=discoveryCopy[locale],[query,setQuery]=useState('');
 const loader=useCallback(async()=>{await discovery.courses(new URLSearchParams({locale,limit:'1'}));const categories=await discovery.categories(locale);return Promise.all(categories.map(async category=>({...category,subjects:await discovery.subjects(category.code,locale)})));},[locale]);
 const {data,error,loading,reload}=useDiscoveryResource(loader,locale,process.env.NODE_ENV==='development'?preview:undefined);
 const visible=data?.filter(category=>[category.name,...category.subjects.map(s=>s.name)].some(n=>n.toLowerCase().includes(query.toLowerCase())));
 return <DiscoveryWorkspace active="categories" title={locale==='en'?'Explore subjects':c.categories} description={locale==='en'?'Find live learning in the topics that matter to you.':c.categoryIntro} search={<PublicSearch placeholder="Search subjects or topics" onSearch={setQuery}/>}>
  <h2 className="market-category-heading">{c.categories}</h2>
  {loading&&<p role="status">{t.checking}</p>}
  {error!==undefined&&<div className="pub-card"><p role="alert">{discoveryError(error,c,t)}</p><button className="pub-button pub-outline" onClick={reload}>{t.retry}</button></div>}
  {visible&&(!visible.length?<p>{c.noCategories}</p>:<div className="market-category-grid">{visible.map(category=><article className="market-category-card market-directory-category" key={category.code}><SubjectIcon code={category.code} name={category.name}/><h3>{category.name}</h3><ul>{category.subjects.slice(0,4).map(s=><li key={s.code}><Link href={'/explore-courses?category='+category.code+'&subject='+s.code}>{s.name}</Link></li>)}</ul><Link className="market-category-link" href={preview?'/design-preview/languages':'/subject-categories/'+category.code}>{locale==='en'?'Browse category →':c.openCategory}</Link></article>)}</div>)}
  <div className="market-subject-cta"><div><h3>Looking for something else?</h3><p>Search all subjects or discover teachers who offer other topics.</p></div><Link className="pub-button" href="/find-teachers">Find teachers</Link></div>
 </DiscoveryWorkspace>;
}
