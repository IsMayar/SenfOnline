'use client';
import { useCallback } from 'react';
import Link from 'next/link';
import { discoveryCopy } from '@senfonline/i18n';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { discovery } from '../api/discovery-client';
import { useDiscoveryResource } from '../hooks/use-discovery-resource';
import { discoveryError } from '../lib/discovery-errors';
import { DiscoveryWorkspace } from '../components/DiscoveryWorkspace';

export function SubjectCategoriesScreen(){
  const {locale,t}=usePreferences(),c=discoveryCopy[locale];
  const loader=useCallback(async()=>{
    // Taxonomy itself has a broader authorization gate; verify discovery access first.
    await discovery.courses(new URLSearchParams({locale,limit:'1'}));
    return discovery.categories(locale);
  },[locale]);
  const {data,error,loading,reload}=useDiscoveryResource(loader,locale);
  return <DiscoveryWorkspace active="categories" title={c.categories} description={c.categoryIntro}>
    {loading&&<p className="panel" role="status">{t.checking}</p>}
    {error!==undefined&&<div className="panel"><p role="alert" className="error">{discoveryError(error,c,t)}</p><button className="secondary" onClick={reload}>{t.retry}</button></div>}
    {data&&(!data.length?<p className="panel">{c.noCategories}</p>:<div className="discovery-grid categories-grid">{data.map(category=><article className="panel discovery-category" key={category.code}>
      <h2>{category.name}</h2><Link className="secondary" href={'/explore-courses?category='+encodeURIComponent(category.code)}>{c.openCategory}</Link>
    </article>)}</div>)}
  </DiscoveryWorkspace>;
}
