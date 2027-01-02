'use client';
import Link from 'next/link';
import { teacherCopy,discoveryCopy } from '@senfonline/i18n';
import { PublicFooter } from '@/features/public-information/components/PublicShell';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';

export default function HomeScreen({teacherEnabled=false,discoveryEnabled=false}: {teacherEnabled?:boolean;discoveryEnabled?:boolean}) {
  const {t,locale}=usePreferences();
  return <main className="landing-foundation">
    <header className="site-header"><BrandLogo/>{discoveryEnabled&&<nav className="discovery-navigation" aria-label={discoveryCopy[locale].courses}><Link href="/explore-courses">{discoveryCopy[locale].courses}</Link><Link href="/find-teachers">{discoveryCopy[locale].teachers}</Link><Link href="/subject-categories">{discoveryCopy[locale].categories}</Link></nav>}<PreferencesControls/><Link className="secondary" href="/sign-in">{t.signIn}</Link></header>
    <section className="landing-content"><h1>{t.browse}</h1><p>{t.tagline}</p>
      <div className="landing-actions"><Link className="primary" href="/sign-up">{t.create}</Link><Link className="secondary" href="/account">{t.account}</Link>{teacherEnabled&&<Link className="secondary" href="/become-a-teacher">{teacherCopy[locale].become}</Link>}</div>
      <p className="staging-note">{t.stage}</p>
    </section>
    <div className="pub-shell pub-footer-only" lang="en" dir="ltr"><PublicFooter/></div>
  </main>;
}
