'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { courseCopy } from '@senfonline/i18n';
export function CourseWorkspace({admin=false,title,children}:{admin?:boolean;title:string;children:ReactNode}){
  const {t,locale}=usePreferences(),c=courseCopy[locale];
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><Link className="secondary" href="/account">{t.account}</Link></header>
    <div className="course-workspace">
      <nav aria-label={c.list} className="course-nav"><Link href="/account">{t.account}</Link><span aria-hidden="true">/</span><Link href={admin?'/admin/courses':'/account/courses'}>{admin?c.adminTitle:c.title}</Link></nav>
      <header className="teacher-heading"><h1>{title}</h1></header>
      <p className="staging-note">{c.staging}</p>
      {children}
    </div>
  </main>;
}
