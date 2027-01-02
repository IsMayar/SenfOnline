'use client';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { discoveryCopy } from '@senfonline/i18n';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';

export function DiscoveryWorkspace({active,title,description,children}:{active:'courses'|'teachers'|'categories';title:string;description?:string;children:ReactNode}){
  const {locale,t}=usePreferences(),c=discoveryCopy[locale];
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><Link href="/account" className="secondary">{t.account}</Link></header>
    <div className="discovery-workspace">
      <nav className="discovery-navigation" aria-label={c.courses}>
        <Link aria-current={active==='courses'?'page':undefined} href="/explore-courses">{c.courses}</Link>
        <Link aria-current={active==='teachers'?'page':undefined} href="/find-teachers">{c.teachers}</Link>
        <Link aria-current={active==='categories'?'page':undefined} href="/subject-categories">{c.categories}</Link>
      </nav>
      <header className="discovery-heading"><h1>{title}</h1>{description&&<p>{description}</p>}</header>
      <p className="staging-note">{c.staging}</p>
      {children}
    </div>
  </main>;
}
