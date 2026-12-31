'use client';
import Link from 'next/link';
import { teacherCopy } from '@senfonline/i18n';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferenceControls } from '@/features/preferences/components/PreferenceControls';
import { usePreferences } from '@/features/preferences/preferences-store';

export default function HomeScreen({teacherEnabled=false}: {teacherEnabled?:boolean}) {
  const {t,locale}=usePreferences();
  return <main className="landing-foundation">
    <header className="site-header"><BrandLogo/><PreferenceControls/><Link className="secondary" href="/sign-in">{t.signIn}</Link></header>
    <section className="landing-content"><h1>{t.browse}</h1><p>{t.tagline}</p>
      <div className="landing-actions"><Link className="primary" href="/sign-up">{t.create}</Link><Link className="secondary" href="/account">{t.account}</Link>{teacherEnabled&&<Link className="secondary" href="/become-a-teacher">{teacherCopy[locale].become}</Link>}</div>
      <p className="staging-note">{t.stage}</p>
    </section>
  </main>;
}
