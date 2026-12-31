'use client';
import Link from 'next/link';
import Image from 'next/image';
import { teacherCopy } from '@senfonline/i18n';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
export function BecomeTeacherScreen(){
  const {locale,t}=usePreferences(),c=teacherCopy[locale];
  return <main className="account-shell">
    <header className="site-header"><BrandLogo/><PreferencesControls/><Link className="secondary" href="/sign-in">{t.signIn}</Link></header>
    <div className="teacher-content">
      <section className="teacher-intro panel">
        <div><h1>{c.become}</h1><p>{c.subtitle}</p><p>{c.steps}</p>
          <div className="teacher-intro-actions"><Link className="primary" href="/account/teacher-application">{c.continue}</Link><Link className="secondary" href="/sign-up">{t.create}</Link></div>
          <p className="staging-note">{c.staging}</p>
        </div>
        <Image className="teacher-intro-image" src="/images/education/learner.webp" alt="" width={1000} height={700} priority/>
      </section>
    </div>
  </main>;
}
