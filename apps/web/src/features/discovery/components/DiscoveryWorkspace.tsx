'use client';
import type { ReactNode } from 'react';
import { PublicShell } from '@/features/public-information/components/PublicShell';
import { Breadcrumb } from '@/features/public-information/components/PublicComponents';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { discoveryCopy } from '@senfonline/i18n';
export function DiscoveryWorkspace({active,title,description,search,children,detail=false}:{active:'courses'|'teachers'|'categories';title:string;description?:string;search?:ReactNode;children:ReactNode;detail?:boolean}){
 const {locale}=usePreferences(),c=discoveryCopy[locale];
 const path={courses:'/explore-courses',teachers:'/find-teachers',categories:'/subject-categories'}[active];
 return <PublicShell marketplace active={path}>
  {!detail&&<section className="market-directory-hero"><div className="pub-container"><Breadcrumb trail={[{label:c[active]}]}/><h1>{title}</h1>{description&&<p>{description}</p>}{search}</div></section>}
  <div className="pub-container market-directory-body">{children}<p className="market-staging">{c.staging}</p></div>
 </PublicShell>;
}
