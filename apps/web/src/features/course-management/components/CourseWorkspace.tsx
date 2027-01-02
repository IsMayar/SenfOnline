'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
import { TeacherShell } from '@/features/teacher-workspace/components/TeacherShell';
import { StudentHeading } from '@/features/student-workspace/components/StudentShell';
import type { TeacherView } from '@/features/teacher-workspace/lib/teacher-design';
import { courseCopy } from '@senfonline/i18n';
export function CourseWorkspace({admin=false,title,children,view='courses'}:{admin?:boolean;title:string;children:ReactNode;view?:TeacherView}){
  const {t,locale}=usePreferences(),c=courseCopy[locale];
  if(!admin)return <TeacherShell view={view}>
    <StudentHeading title={title} subtitle={c.subtitle} back={view==='courses'?undefined:<Link href="/account/courses">← {c.list}</Link>}/>
    <p className="staging-note">{c.staging}</p>
    <div className="course-workspace">{children}</div>
  </TeacherShell>;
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
