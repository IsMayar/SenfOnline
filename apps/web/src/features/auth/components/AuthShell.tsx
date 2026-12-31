'use client';
import Image from 'next/image';
import Link from 'next/link';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { PreferencesControls } from '@/features/preferences/components/PreferencesControls';
import { usePreferences } from '@/features/preferences/state/preferences-store';
export function AuthShell({children}: {children:React.ReactNode}) {
  const {t} = usePreferences();
  return <main className="auth-shell">
    <aside className="auth-aside">
      <BrandLogo />
      <Link className="back" href="/"><span aria-hidden>←</span> {t.back}</Link>
      <div className="auth-promo">
        <Image src="/images/education/learner.webp" alt="" width={1000} height={700} priority className="auth-photo" />
        <h2>{t.classroom}<br/><span>{t.anywhere}</span></h2><p>{t.tagline}</p>
      </div>
    </aside>
    <section className="auth-content">
      <header className="auth-tools"><PreferencesControls /></header>
      <div className="auth-form-wrap">{children}</div>
    </section>
  </main>;
}
